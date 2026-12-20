<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\TicketStatus;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StaffQueueTest extends TestCase
{
    use RefreshDatabase;

    private function actingAsStaff(): void
    {
        Sanctum::actingAs(User::factory()->create());
    }

    public function test_staff_tickets_list_and_status_filtering(): void
    {
        $this->actingAsStaff();

        Ticket::query()->create(['ticket_number' => 1, 'customer_name' => 'A', 'status' => TicketStatus::Waiting]);
        Ticket::query()->create(['ticket_number' => 2, 'customer_name' => 'B', 'status' => TicketStatus::Serving, 'called_at' => now()]);
        Ticket::query()->create(['ticket_number' => 3, 'customer_name' => 'C', 'status' => TicketStatus::Completed, 'finished_at' => now()]);

        $this->getJson('/api/staff/tickets')
            ->assertOk()
            ->assertJsonPath('counts.waiting', 1)
            ->assertJsonPath('counts.serving', 1)
            ->assertJsonPath('counts.completed', 1)
            ->assertJsonPath('counts.skipped', 0)
            ->assertJsonCount(1, 'data.waiting')
            ->assertJsonPath('data.serving.ticket_number', 2);

        $filtered = $this->getJson('/api/staff/tickets?status=waiting')
            ->assertOk()
            ->assertJsonCount(1, 'data.waiting');

        $this->assertArrayNotHasKey('completed', $filtered->json('data'));

        $this->getJson('/api/staff/tickets?status=invalid')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['status']);
    }

    public function test_call_next_complete_skip_and_invalid_transitions(): void
    {
        $this->actingAsStaff();

        // Empty queue returns 404
        $this->postJson('/api/staff/tickets/call-next')->assertNotFound();

        $t1 = Ticket::query()->create(['ticket_number' => 1, 'customer_name' => 'Alice', 'status' => TicketStatus::Waiting]);
        $t2 = Ticket::query()->create(['ticket_number' => 2, 'customer_name' => 'Bob', 'status' => TicketStatus::Waiting]);
        $t3 = Ticket::query()->create(['ticket_number' => 3, 'customer_name' => 'Carol', 'status' => TicketStatus::Waiting]);

        // Call next -> Alice (#1)
        $this->postJson('/api/staff/tickets/call-next')
            ->assertOk()
            ->assertJsonPath('data.id', $t1->id)
            ->assertJsonPath('data.status', 'serving');

        $this->assertNotNull($t1->fresh()->called_at);

        // Call next while serving -> 409
        $this->postJson('/api/staff/tickets/call-next')->assertStatus(409);

        // Cannot complete a waiting ticket -> 422
        $this->postJson("/api/staff/tickets/{$t2->id}/complete")->assertUnprocessable();

        // Complete Alice (#1)
        $this->postJson("/api/staff/tickets/{$t1->id}/complete")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $this->assertNotNull($t1->fresh()->finished_at);

        // Cannot complete or skip an already completed ticket -> 422
        $this->postJson("/api/staff/tickets/{$t1->id}/complete")->assertUnprocessable();
        $this->postJson("/api/staff/tickets/{$t1->id}/skip")->assertUnprocessable();

        // Call next -> Bob (#2), then skip Bob (#2)
        $this->postJson('/api/staff/tickets/call-next')
            ->assertOk()
            ->assertJsonPath('data.id', $t2->id);

        $this->postJson("/api/staff/tickets/{$t2->id}/skip")
            ->assertOk()
            ->assertJsonPath('data.status', 'skipped');

        // Cannot skip an already skipped ticket -> 422
        $this->postJson("/api/staff/tickets/{$t2->id}/skip")->assertUnprocessable();

        // Call next -> Carol (#3), never re-calls #1 or #2
        $this->postJson('/api/staff/tickets/call-next')
            ->assertOk()
            ->assertJsonPath('data.id', $t3->id);
    }

    public function test_skip_waiting_ticket_directly(): void
    {
        $this->actingAsStaff();

        $t1 = Ticket::query()->create(['ticket_number' => 1, 'customer_name' => 'Alice', 'status' => TicketStatus::Waiting]);

        $this->postJson("/api/staff/tickets/{$t1->id}/skip")
            ->assertOk()
            ->assertJsonPath('data.status', 'skipped');

        $this->postJson('/api/staff/tickets/call-next')->assertNotFound();
    }

    public function test_database_enforces_single_serving_partial_unique_index(): void
    {
        Ticket::query()->create([
            'ticket_number' => 1,
            'customer_name' => 'First',
            'status' => TicketStatus::Serving,
            'called_at' => now(),
        ]);

        $this->expectException(UniqueConstraintViolationException::class);

        Ticket::query()->create([
            'ticket_number' => 2,
            'customer_name' => 'Second',
            'status' => TicketStatus::Serving,
            'called_at' => now(),
        ]);
    }

    public function test_database_enforces_status_check_constraint(): void
    {
        $this->expectException(QueryException::class);

        DB::table('tickets')->insert([
            'ticket_number' => 1,
            'customer_name' => 'Invalid',
            'status' => 'bogus',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
