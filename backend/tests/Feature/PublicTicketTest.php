<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\TicketStatus;
use App\Models\Ticket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicTicketTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_can_take_sequential_tickets_with_trimmed_name(): void
    {
        $first = $this->postJson('/api/tickets', ['customer_name' => '  Alice  '])
            ->assertCreated()
            ->assertJsonPath('data.ticket_number', 1)
            ->assertJsonPath('data.customer_name', 'Alice')
            ->assertJsonPath('data.status', 'waiting')
            ->assertJsonPath('meta.customers_ahead', 0)
            ->assertJsonPath('meta.currently_serving', null);

        $this->assertNotNull($first->json('data.id'));

        $this->postJson('/api/tickets', ['customer_name' => 'Bob'])
            ->assertCreated()
            ->assertJsonPath('data.ticket_number', 2)
            ->assertJsonPath('meta.customers_ahead', 1);

        $this->postJson('/api/tickets', ['customer_name' => 'Carol'])
            ->assertCreated()
            ->assertJsonPath('data.ticket_number', 3)
            ->assertJsonPath('meta.customers_ahead', 2);
    }

    public function test_create_ticket_validation_rejects_invalid_names(): void
    {
        $this->postJson('/api/tickets', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer_name']);

        $this->postJson('/api/tickets', ['customer_name' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer_name']);

        $this->postJson('/api/tickets', ['customer_name' => '   '])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer_name']);

        $this->postJson('/api/tickets', ['customer_name' => str_repeat('a', 101)])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['customer_name']);
    }

    public function test_show_ticket_returns_ahead_count_ignoring_completed_and_skipped(): void
    {
        Ticket::query()->create([
            'ticket_number' => 1,
            'customer_name' => 'Completed User',
            'status' => TicketStatus::Completed,
            'finished_at' => now(),
        ]);

        Ticket::query()->create([
            'ticket_number' => 2,
            'customer_name' => 'Skipped User',
            'status' => TicketStatus::Skipped,
            'finished_at' => now(),
        ]);

        $serving = Ticket::query()->create([
            'ticket_number' => 3,
            'customer_name' => 'Serving User',
            'status' => TicketStatus::Serving,
            'called_at' => now(),
        ]);

        Ticket::query()->create([
            'ticket_number' => 4,
            'customer_name' => 'Waiting One',
            'status' => TicketStatus::Waiting,
        ]);

        $target = Ticket::query()->create([
            'ticket_number' => 5,
            'customer_name' => 'Target User',
            'status' => TicketStatus::Waiting,
        ]);

        $this->getJson("/api/tickets/{$target->id}")
            ->assertOk()
            ->assertJsonPath('data.ticket_number', 5)
            ->assertJsonPath('meta.customers_ahead', 1)
            ->assertJsonPath('meta.currently_serving', 3);

        $this->getJson("/api/tickets/{$serving->id}")
            ->assertOk()
            ->assertJsonPath('meta.customers_ahead', 0)
            ->assertJsonPath('meta.currently_serving', 3);
    }

    public function test_show_unknown_ticket_returns_404_json(): void
    {
        $this->getJson('/api/tickets/00000000-0000-0000-0000-000000000000')
            ->assertNotFound()
            ->assertHeader('content-type', 'application/json');

        $this->getJson('/api/tickets/not-a-uuid')
            ->assertNotFound()
            ->assertHeader('content-type', 'application/json');
    }
}
