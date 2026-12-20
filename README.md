# Queue Management System

A simple queue management system for a single service center and single counter, built with **Laravel (PHP)**, **PostgreSQL**, and **React (Vite)**.

## Tech Stack
- **Backend:** Laravel (REST API, Sanctum authentication)
- **Database:** PostgreSQL
- **Frontend:** React (Vite)

## Project Structure
- `backend/` — Laravel REST API *(coming next)*
- `frontend/` — React (Vite) application *(coming next)*
- `PROJECT_PLAN.md` — Architecture, database design, queue rules, and build plan

## Setup Steps
*(To be completed once `backend/` and `frontend/` are scaffolded.)*

## Staff Login Details
*(To be added after creating the staff user seeder.)*

## Assumptions
- Single service center and single counter.
- Only one customer can be in `serving` status at a time.
- Live updates use polling every 3–5 seconds (no WebSockets).
- `completed` and `skipped` are terminal states and leave the waiting queue.
