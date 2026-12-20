<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\TicketStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    use HasUuids;

    /** @var list<string> */
    protected $fillable = [
        'ticket_number',
        'customer_name',
        'status',
        'called_at',
        'finished_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'ticket_number' => 'integer',
            'status' => TicketStatus::class,
            'called_at' => 'datetime',
            'finished_at' => 'datetime',
        ];
    }
}
