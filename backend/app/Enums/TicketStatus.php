<?php

declare(strict_types=1);

namespace App\Enums;

enum TicketStatus: string
{
    case Waiting = 'waiting';
    case Serving = 'serving';
    case Completed = 'completed';
    case Skipped = 'skipped';

    public function canTransitionTo(self $to): bool
    {
        return in_array($to, match ($this) {
            self::Waiting => [self::Serving, self::Skipped],
            self::Serving => [self::Completed, self::Skipped],
            default => [],
        }, true);
    }

    public function isFinal(): bool
    {
        return in_array($this, [self::Completed, self::Skipped], true);
    }
}
