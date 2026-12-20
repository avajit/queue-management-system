<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Enums\TicketStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\StaffTicketIndexRequest;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Services\TicketService;
use Illuminate\Http\JsonResponse;

class StaffTicketController extends Controller
{
    public function __construct(private readonly TicketService $ticketService) {}

    public function index(StaffTicketIndexRequest $request): JsonResponse
    {
        $only = $request->statusFilter();
        $result = $this->ticketService->groupedForStaff($only);

        $data = [];
        foreach ($result['groups'] as $key => $value) {
            if ($key === TicketStatus::Serving->value) {
                $data[$key] = $value ? TicketResource::make($value) : null;
            } else {
                $data[$key] = TicketResource::collection($value);
            }
        }

        return response()->json([
            'data' => $data,
            'counts' => $result['counts'],
        ]);
    }

    public function callNext(): JsonResponse
    {
        $ticket = $this->ticketService->callNext();

        return response()->json([
            'data' => TicketResource::make($ticket),
        ]);
    }

    public function complete(Ticket $ticket): JsonResponse
    {
        $updated = $this->ticketService->complete($ticket);

        return response()->json([
            'data' => TicketResource::make($updated),
        ]);
    }

    public function skip(Ticket $ticket): JsonResponse
    {
        $updated = $this->ticketService->skip($ticket);

        return response()->json([
            'data' => TicketResource::make($updated),
        ]);
    }
}
