<?php

declare(strict_types=1);

use App\Http\Controllers\Api\StaffAuthController;
use App\Http\Controllers\Api\StaffTicketController;
use App\Http\Controllers\Api\TicketController;
use Illuminate\Support\Facades\Route;

Route::post('/tickets', [TicketController::class, 'store'])->middleware('throttle:30,1');
Route::get('/tickets/{ticket}', [TicketController::class, 'show'])->whereUuid('ticket');

Route::prefix('staff')->group(function () {
    Route::post('/login', [StaffAuthController::class, 'login'])->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/register', [StaffAuthController::class, 'register']);
        Route::post('/logout', [StaffAuthController::class, 'logout']);
        Route::get('/tickets', [StaffTicketController::class, 'index']);
        Route::post('/tickets/call-next', [StaffTicketController::class, 'callNext']);
        Route::post('/tickets/{ticket}/complete', [StaffTicketController::class, 'complete'])->whereUuid('ticket');
        Route::post('/tickets/{ticket}/skip', [StaffTicketController::class, 'skip'])->whereUuid('ticket');
    });
});
