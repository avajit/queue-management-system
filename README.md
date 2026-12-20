# Queue Management System

A queue management system for a single service center and single counter, built with **Laravel (PHP 8.4)**, **PostgreSQL 18**, and **React (Vite)**.

## Requirements
- PHP 8.4 (with `curl`, `fileinfo`, `mbstring`, `openssl`, `pdo_pgsql`, `pgsql`, `zip`)
- Composer
- Node.js 20+ and npm
- PostgreSQL 18

## Setup

### 1. Create PostgreSQL Databases
Create two empty PostgreSQL databases before migrating/testing:
```sql
CREATE DATABASE queue_system;
CREATE DATABASE queue_system_test;
```

### 2. Backend
```bash
cd backend
composer install
cp .env.example .env        # set DB_HOST, DB_PORT, DB_DATABASE=queue_system, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate --seed  # creates tables and seeds the admin user (safe to re-run)
php artisan serve           # http://localhost:8000
```
> For production, set `APP_DEBUG=false` in `backend/.env` so error JSON responses do not include stack traces.

### 3. Frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to http://localhost:8000)
```

### 4. Tests & Code Style
Ensure `queue_system_test` exists and PostgreSQL credentials match `backend/.env` (or pass `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD` as env vars), then run:
```bash
cd backend
php artisan test
./vendor/bin/pint --test
```

For the frontend:
```bash
cd frontend
npm run lint
npm run build
```

## How to Use
- **Customer Page:** `http://localhost:5173` — Enter a name to get a ticket, view status and `customers_ahead`, copy/bookmark the ticket link (`/?ticket=<uuid>`). No customer login needed.
- **Staff Login (Seeded Admin):** `http://localhost:5173/staff/login`
  - **Email:** `admin@gmail.com`
  - **Password:** `Admin@12`
  - Seeded with `is_admin = true`. Only the admin can create additional staff accounts via the **Add staff** button in the Staff Dashboard (or `POST /api/staff/register`). Non-admin staff receive `403 Forbidden` if they call it.
- **Live Updates:** Both Customer and Staff pages refresh automatically every **4 seconds** using polling (no manual refresh needed).

## Endpoints (9)
- `POST /api/tickets` — Create a new ticket (public)
- `GET /api/tickets/{ticket}` — Poll ticket status, `customers_ahead`, and `currently_serving` (public)
- `POST /api/staff/login` — Staff login (returns Sanctum token + user including `is_admin`)
- `POST /api/staff/register` — Register a new staff account (Sanctum — **admin only**, `403` for non-admin staff)
- `POST /api/staff/logout` — Staff logout (revokes current Sanctum token)
- `GET /api/staff/tickets` — List tickets grouped by status with counts (Sanctum, optional `?status=`)
- `POST /api/staff/tickets/call-next` — Call next `waiting` ticket into `serving` (Sanctum)
- `POST /api/staff/tickets/{ticket}/complete` — Mark `serving` ticket as `completed` (Sanctum)
- `POST /api/staff/tickets/{ticket}/skip` — Mark `waiting` or `serving` ticket as `skipped` (Sanctum)

## Design Decisions
- **UUID primary keys:** Tickets use UUIDs (`HasUuids`) with `->whereUuid('ticket')` route constraints so public lookup URLs cannot be guessed sequentially, while `ticket_number` increments globally (`1, 2, 3...`).
- **ACID & concurrency:** Ticket creation runs inside `DB::transaction()` with `pg_advisory_xact_lock(1001)` to prevent duplicate numbers under parallel requests.
- **Single serving ticket:** Enforced in `TicketService` (`lockForUpdate()`) and at the database level via a PostgreSQL partial unique index (`tickets_single_serving`).
- **State machine:** Valid status transitions are defined in `App\Enums\TicketStatus` and enforced in `TicketService`.
- **Polling:** Both Customer and Staff pages use a `setTimeout`-chained `usePolling` hook (every 4 seconds) with `AbortController` cleanup so requests never overlap or update unmounted components.
- **Customer persistence:** Ticket UUID is validated and saved in both `localStorage` and `/?ticket=<uuid>` URL query params so refreshing or clearing `localStorage` does not lose the ticket; `<meta name="referrer" content="no-referrer">` prevents leaking the UUID externally.

## Assumptions
- Single service center and single counter (`Counter 1`).
- Ticket numbers are global and never reset.
- `customers_ahead` counts `waiting` tickets with a lower `ticket_number`; `currently_serving` is returned separately.
- One customer may take multiple tickets.
- Staff can skip either a `waiting` or `serving` ticket.
- Staff list returns the 50 most recent `completed` and `skipped` tickets.
- One seeded admin account (`is_admin = true`); no public registration. Only the admin can register additional staff accounts (which always get `is_admin = false`).

## Not Implemented / Unfinished
- WebSockets (optional bonus) are not implemented; 4-second HTTP polling is used as specified.
