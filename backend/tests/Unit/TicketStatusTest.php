<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Enums\TicketStatus;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class TicketStatusTest extends TestCase
{
    #[DataProvider('transitionProvider')]
    public function test_can_transition_to(TicketStatus $from, TicketStatus $to, bool $expected): void
    {
        $this->assertSame($expected, $from->canTransitionTo($to));
    }

    /**
     * @return array<string, array{TicketStatus, TicketStatus, bool}>
     */
    public static function transitionProvider(): array
    {
        return [
            'waiting -> waiting' => [TicketStatus::Waiting, TicketStatus::Waiting, false],
            'waiting -> serving' => [TicketStatus::Waiting, TicketStatus::Serving, true],
            'waiting -> completed' => [TicketStatus::Waiting, TicketStatus::Completed, false],
            'waiting -> skipped' => [TicketStatus::Waiting, TicketStatus::Skipped, true],

            'serving -> waiting' => [TicketStatus::Serving, TicketStatus::Waiting, false],
            'serving -> serving' => [TicketStatus::Serving, TicketStatus::Serving, false],
            'serving -> completed' => [TicketStatus::Serving, TicketStatus::Completed, true],
            'serving -> skipped' => [TicketStatus::Serving, TicketStatus::Skipped, true],

            'completed -> waiting' => [TicketStatus::Completed, TicketStatus::Waiting, false],
            'completed -> serving' => [TicketStatus::Completed, TicketStatus::Serving, false],
            'completed -> completed' => [TicketStatus::Completed, TicketStatus::Completed, false],
            'completed -> skipped' => [TicketStatus::Completed, TicketStatus::Skipped, false],

            'skipped -> waiting' => [TicketStatus::Skipped, TicketStatus::Waiting, false],
            'skipped -> serving' => [TicketStatus::Skipped, TicketStatus::Serving, false],
            'skipped -> completed' => [TicketStatus::Skipped, TicketStatus::Completed, false],
            'skipped -> skipped' => [TicketStatus::Skipped, TicketStatus::Skipped, false],
        ];
    }

    public function test_is_final(): void
    {
        $this->assertFalse(TicketStatus::Waiting->isFinal());
        $this->assertFalse(TicketStatus::Serving->isFinal());
        $this->assertTrue(TicketStatus::Completed->isFinal());
        $this->assertTrue(TicketStatus::Skipped->isFinal());
    }
}
