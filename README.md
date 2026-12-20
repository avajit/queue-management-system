# Queue Management System

A queue management system for a single service center and single counter, built with **Laravel (PHP 8.4)**, **PostgreSQL 18**, and **React (Vite)**.

## Requirements
- PHP 8.4 (with `curl`, `fileinfo`, `mbstring`, `openssl`, `pdo_pgsql`, `pgsql`, `zip`)
- Composer
- Node.js 20+ and npm
- PostgreSQL 18

## Setup

### 1. Backend
```bash
cd backend
composer install
cp .env.example .env        # configure DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate --seed
php artisan serve           # http://localhost:8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to http://localhost:8000)
```

### 3. Tests
Create a PostgreSQL database named `queue_system_test`, configure `backend/phpunit.xml` if needed, and run:
```bash
cd backend
php artisan test
```

## Staff Login (Seeded Admin)
- **URL:** `http://localhost:5173/staff/login`
- **Email:** `staff@example.com`
- **Password:** `password`
- *(Seeded with `is_admin = true` so only this admin can register additional staff accounts via the **Add staff** button or `POST /api/staff/register`.)*

## Endpoints (9)
- `POST /api/tickets` — Create a new ticket (public)
- `GET /api/tickets/{ticket}` — Poll ticket status, `customers_ahead`, and `currently_serving` (public)
- `POST /api/staff/login` — Staff login (Sanctum token)
- `POST /api/staff/register` — Register a new staff account (Sanctum — **admin only**, returns `403` for non-admin staff)
- `POST /api/staff/logout` — Staff logout (Sanctum)
- `GET /api/staff/tickets` — List tickets grouped by status with counts (Sanctum)
- `POST /api/staff/tickets/call-next` — Call next `waiting` ticket into `serving` (Sanctum)
- `POST /api/staff/tickets/{ticket}/complete` — Mark `serving` ticket as `completed` (Sanctum)
- `POST /api/staff/tickets/{ticket}/skip` — Mark `waiting` or `serving` ticket as `skipped` (Sanctum)

## Design Decisions
- **UUID primary keys:** Tickets use UUIDs (`HasUuids`) so public lookup URLs cannot be guessed sequentially, while `ticket_number` increments globally (`1, 2, 3...`).
- **ACID & concurrency:** Ticket creation runs inside `DB::transaction()` with `pg_advisory_xact_lock(1001)`.
- **Single serving ticket:** Enforced in `TicketService` (`lockForUpdate()`) and at the database level via a PostgreSQL partial unique index (`tickets_single_serving`).
- **State machine:** Valid status transitions are defined in `App\Enums\TicketStatus`.
- **Polling:** Both Customer and Staff pages use a `setTimeout`-chained `usePolling` hook (every 4 seconds) with `AbortController` cleanup so requests never overlap.
- **Customer persistence:** Ticket UUID is saved in both `localStorage` and `/?ticket=<uuid>` URL query params so a page refresh or accidental `localStorage` clear preserves access to the ticket.

## Assumptions
- Single service center and single counter.
- Ticket numbers are global and never reset.
- `customers_ahead` counts `waiting` tickets with a lower `ticket_number`; `currently_serving` is returned separately.
- One customer may take multiple tickets.
- Staff can skip either a `waiting` or `serving` ticket.
- Staff list returns the 50 most recent `completed` and `skipped` tickets.
- Single seeded staff user; no registration.

## Not Implemented / Unfinished
- WebSockets (optional bonus) are not implemented; 4-second polling is used as specified.
