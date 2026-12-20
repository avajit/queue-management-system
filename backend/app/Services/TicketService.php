<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\TicketStatus;
use App\Exceptions\EmptyQueueException;
use App\Exceptions\InvalidTicketTransitionException;
use App\Exceptions\ServingTicketExistsException;
use App\Models\Ticket;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;

class TicketService
{
    private const ADVISORY_LOCK_KEY = 1001;

    private const HISTORY_LIMIT = 50;

    public function create(string $name): Ticket
    {
        return DB::transaction(function () use ($name): Ticket {
            DB::statement('SELECT pg_advisory_xact_lock(?)', [self::ADVISORY_LOCK_KEY]);

            $nextNumber = ((int) Ticket::query()->max('ticket_number')) + 1;

            return Ticket::query()->create([
                'ticket_number' => $nextNumber,
                'customer_name' => $name,
                'status' => TicketStatus::Waiting,
            ]);
        });
    }

    public function customersAhead(Ticket $ticket): int
    {
        if ($ticket->status !== TicketStatus::Waiting) {
            return 0;
        }

        return Ticket::query()
            ->where('status', TicketStatus::Waiting)
            ->where('ticket_number', '<', $ticket->ticket_number)
            ->count();
    }

    public function currentlyServing(): ?Ticket
    {
        return Ticket::query()
            ->where('status', TicketStatus::Serving)
            ->first();
    }

    public function callNext(): Ticket
    {
        return DB::transaction(function (): Ticket {
            $alreadyServing = Ticket::query()
                ->where('status', TicketStatus::Serving)
                ->lockForUpdate()
                ->exists();

            if ($alreadyServing) {
                throw new ServingTicketExistsException;
            }

            $next = Ticket::query()
                ->where('status', TicketStatus::Waiting)
                ->orderBy('ticket_number')
                ->lockForUpdate()
                ->first();

            if (! $next) {
                throw new EmptyQueueException;
            }

            try {
                return $this->transition($next, TicketStatus::Serving, [
                    'called_at' => now(),
                ]);
            } catch (UniqueConstraintViolationException) {
                throw new ServingTicketExistsException;
            }
        });
    }

    public function complete(Ticket $ticket): Ticket
    {
        return DB::transaction(function () use ($ticket): Ticket {
            $locked = Ticket::query()->lockForUpdate()->findOrFail($ticket->id);

            if ($locked->status !== TicketStatus::Serving) {
                throw new InvalidTicketTransitionException(
                    sprintf('Cannot change ticket from %s to %s.', $locked->status->value, TicketStatus::Completed->value)
                );
            }

            return $this->transition($locked, TicketStatus::Completed, [
                'finished_at' => now(),
            ]);
        });
    }

    public function skip(Ticket $ticket): Ticket
    {
        return DB::transaction(function () use ($ticket): Ticket {
            $locked = Ticket::query()->lockForUpdate()->findOrFail($ticket->id);

            return $this->transition($locked, TicketStatus::Skipped, [
                'finished_at' => now(),
            ]);
        });
    }

    /**
     * @return array{
     *     groups: array<string, Ticket|Collection<int, Ticket>|null>,
     *     counts: array{waiting: int, serving: int, completed: int, skipped: int}
     * }
     */
    public function groupedForStaff(?TicketStatus $only = null): array
    {
        $rawCounts = Ticket::query()
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $counts = [
            'waiting' => (int) ($rawCounts[TicketStatus::Waiting->value] ?? 0),
            'serving' => (int) ($rawCounts[TicketStatus::Serving->value] ?? 0),
            'completed' => (int) ($rawCounts[TicketStatus::Completed->value] ?? 0),
            'skipped' => (int) ($rawCounts[TicketStatus::Skipped->value] ?? 0),
        ];

        $groups = [];

        if ($only === null || $only === TicketStatus::Serving) {
            $groups['serving'] = $this->currentlyServing();
        }

        if ($only === null || $only === TicketStatus::Waiting) {
            $groups['waiting'] = Ticket::query()
                ->where('status', TicketStatus::Waiting)
                ->orderBy('ticket_number')
                ->get();
        }

        if ($only === null || $only === TicketStatus::Completed) {
            $groups['completed'] = Ticket::query()
                ->where('status', TicketStatus::Completed)
                ->orderByDesc('finished_at')
                ->orderByDesc('ticket_number')
                ->limit(self::HISTORY_LIMIT)
                ->get();
        }

        if ($only === null || $only === TicketStatus::Skipped) {
            $groups['skipped'] = Ticket::query()
                ->where('status', TicketStatus::Skipped)
                ->orderByDesc('finished_at')
                ->orderByDesc('ticket_number')
                ->limit(self::HISTORY_LIMIT)
                ->get();
        }

        return [
            'groups' => $groups,
            'counts' => $counts,
        ];
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function transition(Ticket $ticket, TicketStatus $to, array $attributes = []): Ticket
    {
        if (! $ticket->status->canTransitionTo($to)) {
            throw new InvalidTicketTransitionException(
                sprintf('Cannot change ticket from %s to %s.', $ticket->status->value, $to->value)
            );
        }

        $ticket->forceFill([
            'status' => $to,
            ...$attributes,
        ])->save();

        return $ticket->refresh();
    }
}
