<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTicketRequest;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Services\TicketService;
use Illuminate\Http\JsonResponse;

class TicketController extends Controller
{
    public function __construct(private readonly TicketService $ticketService) {}

    public function store(StoreTicketRequest $request): JsonResponse
    {
        $ticket = $this->ticketService->create($request->validated('customer_name'));

        return response()->json($this->payload($ticket), 201);
    }

    public function show(Ticket $ticket): JsonResponse
    {
        return response()->json($this->payload($ticket));
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(Ticket $ticket): array
    {
        return [
            'data' => TicketResource::make($ticket),
            'meta' => [
                'customers_ahead' => $this->ticketService->customersAhead($ticket),
                'currently_serving' => $this->ticketService->currentlyServing()?->ticket_number,
            ],
        ];
    }
}
