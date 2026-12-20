# Queue Management System — Project Plan & Architecture

> Based on [Fullstack dev Assessment.pdf](./Fullstack%20dev%20Assessment.pdf) (1 service center, 1 counter).

---

## 1. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| **Backend** | **Laravel (PHP 8.4)** | RESTful JSON API, validation (`FormRequest`), queue business logic, Sanctum auth |
| **Database** | **PostgreSQL 18** | Migrations + Seeders (1 seeded staff user) |
| **Frontend** | **React (Vite)** | Single-page app with `fetch`/`axios` and `setInterval` polling (3–5s) |
| **Auth** | **Laravel Sanctum** | Staff dashboard login only (no customer login) |
| **Version Control** | **Git** | Single repository (`backend/` + `frontend/`) |

### Explicitly Not Included (Per Assessment)
- No Docker, CI/CD, or cloud deployment
- No multiple centers or counters
- No SMS/email notifications
- No analytics or waiting-time estimates
- No roles/permissions system
- No API documentation (Swagger/Postman) or screenshots
- *(Optional bonus skipped unless added later: WebSockets instead of polling)*

---

## 2. Local Environment Prerequisites

Before scaffolding Laravel, ensure:
1. **PHP (`php.ini`)** is configured with required extensions enabled:
   - `openssl`, `mbstring`, `pdo_pgsql`, `pgsql`, `curl`, `fileinfo`, `zip`
2. **Composer** is installed (PHP package manager).
3. **PostgreSQL** service is running with a database created (e.g., `queue_system`).
4. **Node.js & npm** are available for the React (Vite) frontend.

---

## 3. Database Design (PostgreSQL)

### `users` (Staff)
| Column | Type | Notes |
|---|---|---|
| `id` | `bigIncrements` | Primary key |
| `name` | `string` | Staff display name |
| `email` | `string` (unique) | Staff login email |
| `password` | `string` | Hashed password |
| `timestamps` | `timestamp` | `created_at`, `updated_at` |

### `tickets`
| Column | Type | Notes |
|---|---|---|
| `id` | `bigIncrements` | Primary key |
| `ticket_number` | `integer` (unique) | Sequential auto-generated queue number (`1, 2, 3, ...`) |
| `customer_name` | `string` | Customer's entered name |
| `status` | `string` (indexed) | Enum/check: `waiting`, `serving`, `completed`, `skipped` |
| `called_at` | `timestamp` (nullable) | When staff called the ticket |
| `completed_at` | `timestamp` (nullable) | When ticket was marked `completed` or `skipped` |
| `timestamps` | `timestamp` | `created_at`, `updated_at` |

> **Concurrency / Integrity Rule:** Only **one** ticket can have `status = 'serving'` at any time (enforced in backend service/transaction + PostgreSQL partial unique index on `status` where `status = 'serving'`).

---

## 4. Core Features & How They Work

### A. Customer Page (`/`) — No Login Required
1. **Take a Ticket:**
   - Customer enters their name and submits.
   - Backend validates `customer_name` (required, string, max length), generates the next sequential `ticket_number` inside a DB transaction, sets `status = 'waiting'`, and returns the ticket.
   - Frontend stores the active ticket ID/number in `localStorage` so a page reload doesn't lose their place.
2. **Track Ticket Status & People Ahead:**
   - Displays `ticket_number`, `customer_name`, current `status`, and `customers_ahead` (count of `waiting` tickets with `ticket_number < current.ticket_number`).
   - Also shows which ticket is currently being served (if any).
3. **Live Updates:**
   - Polls `GET /api/tickets/{id}` every **3–5 seconds** (`setInterval`). No manual refresh needed.

### B. Staff Dashboard (`/staff` & `/staff/login`) — Login Required
1. **Staff Login:**
   - Logs in with seeded credentials via `POST /api/staff/login` (returns Sanctum token).
2. **View Tickets by Status:**
   - Shows tabs/sections for `serving` (current customer), `waiting` (in queue order), `completed`, and `skipped`.
3. **Staff Actions (Queue Controls):**
   - **Call Next Customer (`POST /api/staff/tickets/call-next`):**
     - Blocked if a customer is already `serving` (must complete or skip current first).
     - Picks the lowest `ticket_number` with `status = 'waiting'` and moves it to `serving` (`called_at = now()`).
   - **Mark Current as Completed (`POST /api/staff/tickets/{id}/complete`):**
     - Allowed **only** if ticket is currently `serving`.
     - Moves ticket to `completed` (`completed_at = now()`), leaving the waiting queue.
   - **Skip a Customer (`POST /api/staff/tickets/{id}/skip`):**
     - Allowed **only** if ticket is currently `serving` or `waiting`.
     - Moves ticket to `skipped` (`completed_at = now()`), leaving the waiting queue.
4. **Live Updates:**
   - Polls `GET /api/staff/tickets` every **3–5 seconds** (`setInterval`).

---

## 5. Queue Rules & Edge Cases

- **Auto-generated sequential numbers:** `ticket_number = (MAX(ticket_number) ?? 0) + 1` inside a DB transaction (or PostgreSQL sequence/lock) to prevent duplicates on simultaneous requests.
- **One customer served at a time:** Attempting to call next while someone is `serving` returns `409 Conflict` / `422 Unprocessable Entity` with a clear error message.
- **No waiting customers:** Calling next when the `waiting` queue is empty returns a clear `404`/`422` message.
- **Invalid status transitions blocked:**
  - `waiting` → `serving`, `skipped` (cannot jump straight to `completed`)
  - `serving` → `completed`, `skipped`
  - `completed` → *(terminal, no transitions allowed)*
  - `skipped` → *(terminal, no transitions allowed)*
- **Request validation:** All endpoints use Laravel `FormRequest` validation and return consistent JSON errors (`422`).

---

## 6. API Endpoints Summary

### Public (Customer)
- `POST /api/tickets` — Create a new ticket (`customer_name`)
- `GET /api/tickets/{id}` — Get ticket details, status, `customers_ahead`, and currently serving ticket

### Staff (Protected by Sanctum)
- `POST /api/staff/login` — Authenticate staff user
- `POST /api/staff/logout` — Revoke token
- `GET /api/staff/tickets` — List tickets grouped/filtered by status
- `POST /api/staff/tickets/call-next` — Call next `waiting` ticket into `serving`
- `POST /api/staff/tickets/{id}/complete` — Mark `serving` ticket as `completed`
- `POST /api/staff/tickets/{id}/skip` — Mark `waiting` or `serving` ticket as `skipped`

---

## 7. Build Order

1. **Environment Setup:** Configure `php.ini` extensions, install Composer, verify PostgreSQL database.
2. **Backend (`backend/`):**
   - Create Laravel project, configure `.env` for PostgreSQL & Sanctum.
   - Create migrations (`users`, `tickets`) & `StaffUserSeeder`.
   - Implement `TicketService` (queue rules & transactions), `FormRequest` validators, and API controllers/routes.
   - Write feature tests for queue rules & invalid transitions.
3. **Frontend (`frontend/`):**
   - Scaffold React (Vite) app.
   - Build Customer Page (take ticket + live polling status).
   - Build Staff Login & Staff Dashboard (tabs by status + call next / complete / skip + live polling).
4. **Submission Prep:**
   - Initialize Git repo with clean commits.
   - Write `README.md` (setup steps, seeded staff login credentials, assumptions).
