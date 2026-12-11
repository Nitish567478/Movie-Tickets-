# StagePass — Event & Movie Ticket Booking System

A full-stack **Event & Movie Ticket Booking System** with **Interactive Theatre Seat Selection**, **Temporary Seat Holds**, **Dynamic Category Pricing**, and **ACID MongoDB Transactions**, built incrementally using Test-Driven Development (TDD).

---

## Features

### User & Visitor Workflows
- **Browse & Search Upcoming Events / Movies:** Filter by event name, venue, category (`movie`, `concert`, `conference`, `sports`, `theatre`, `other`), date range, and price range with pagination.
- **Event Details Page:** View poster/image, description, venue, local date, showtime, duration, category price range, and seat availability before entering seat selection.
- **Interactive Theatre Seat Selection (`/events/:eventId/seats`):**
  - Realistic cinema grid with `SCREEN` header, row labels (`A`, `B`, ...), and `Left`, `Middle`, and `Right` aisle-separated sections.
  - Configurable seat categories (`Front`, `Middle`, `Back`, `Corner`) with independent dynamic pricing.
  - Distinct visual states & legend: **Available** (green), **Selected** (blue), **Booked** (red), and **Temporarily Held** (orange), plus hover/focus inspection tooltips.
  - Temporary seat holds with configurable expiration (default 5 minutes) and configurable per-booking seat limit (default 10 seats).
  - Live booking summary calculated from server-stored prices; backend recalculates and enforces authoritative totals on confirmation.
- **My Bookings & Cancellation:** View confirmed and cancelled reservations (including seat numbers, categories, and per-seat price snapshots) and cancel eligible bookings before the event starts, restoring seats atomically in one transaction.

### Admin Workflows
- **Protected Admin Dashboard (`/admin`):** Create, edit, and delete events (blocked with `409 Conflict` when confirmed bookings exist), add seats, inspect live `Available` / `Booked` / `Temporarily Held` seat counts, configure theatre layouts (`rows`, `seatsPerRow`, `left/middle/right` sections, hold duration, max seats), and update category prices for future bookings without altering confirmed booking snapshots.

### Security & Concurrency Guarantees
- Passwords hashed with `bcryptjs` (`select: false` on `passwordHash`); public registration strictly enforces `role: 'user'`.
- JWT authentication verified on every protected request against MongoDB (deleted users cannot reuse stale tokens).
- `helmet`, explicit `CLIENT_URL` CORS allowlist, Zod input validation, escaped regex search filters, and safe error responses.
- Multi-document MongoDB transactions (`session.withTransaction`) combined with conditional atomic updates prevent overselling, double holding, and double cancellation under concurrent requests.

---

## Technology Stack

- **Backend:** Node.js (v22 LTS), Express.js (ES modules), MongoDB + Mongoose, Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`
- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router v7, native `fetch` API client
- **Testing:** Vitest, Supertest, `mongodb-memory-server` (isolated `MongoMemoryReplSet` test infrastructure only), React Testing Library, `@testing-library/user-event`, `jsdom`
- **CI:** GitHub Actions (`.github/workflows/ci.yml`)

---

## Project Architecture & Folder Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml                 # Automated backend & frontend CI checks
├── backend/
│   ├── src/
│   │   ├── config/database.js     # MongoDB Mongoose connection
│   │   ├── models/                # User, Event, Seat, Booking schemas & indexes
│   │   ├── repositories/          # Data access & conditional atomic queries
│   │   ├── services/              # Business rules & transaction boundaries
│   │   ├── controllers/           # HTTP request/response handlers
│   │   ├── routes/                # Express route definitions & middleware wiring
│   │   ├── middleware/            # authenticate, authorizeAdmin, validateRequest, errorHandler
│   │   ├── validators/            # Zod input schemas
│   │   ├── scripts/               # seedAdmin.js & seedMovies.js
│   │   ├── utils/                 # ApiError, asyncHandler, runInTransaction
│   │   ├── app.js                 # Express app configuration
│   │   └── server.js              # Server entrypoint
│   ├── tests/
│   │   ├── helpers/testDb.js      # Isolated MongoMemoryReplSet test helper
│   │   ├── unit/                  # Pure unit tests
│   │   └── integration/           # Supertest API & concurrency integration tests
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
├── frontend/
│   ├── public/posters/            # Local movie poster images
│   ├── src/
│   │   ├── app/                   # App shell & React Router routes
│   │   ├── components/            # Shared UI & seats/ components (SeatLayout, SeatRow, SeatButton, etc.)
│   │   ├── context/               # AuthContext (JWT session persistence via localStorage)
│   │   ├── pages/                 # Events, EventDetails, SeatSelection, Login, Register, MyBookings, AdminDashboard
│   │   ├── services/              # fetch API client & endpoint wrappers
│   │   └── utils/                 # Local timezone date/currency formatters
│   ├── tests/                     # Vitest + React Testing Library interaction tests
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── prompts/                       # AI session prompt-history instructions & exports
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v20+ (tested on Node.js v22.19.0) and **npm**
- **MongoDB** configured as a replica-set-capable deployment:
  - **MongoDB Atlas** (`mongodb+srv://...`, replica set enabled by default), **or**
  - **Local MongoDB replica set (`rs0`)** / Docker single-node replica set (required for multi-document ACID transactions).

---

## Database Setup (Replica Set Requirement)

Because booking confirmation, seat holds, and cancellations update multiple documents atomically using MongoDB transactions, the database **must** support replica sets.

### Option A: MongoDB Atlas (Recommended)
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow your IP address in Network Access.
3. Copy your `mongodb+srv://...` connection string into `backend/.env` as `MONGODB_URI` (include a database name such as `/event_ticket_booking?retryWrites=true&w=majority`).

### Option B: Local Docker Single-Node Replica Set
```powershell
docker run -d --name mongo-rs -p 27017:27017 mongo:8 --replSet rs0
docker exec -it mongo-rs mongosh --eval "rs.initiate()"
```
Then set `MONGODB_URI=mongodb://127.0.0.1:27017/event_ticket_booking?replicaSet=rs0` in `backend/.env`.

### Option C: Local Windows MongoDB Replica Set
1. Ensure MongoDB Server is installed and create a data directory (`C:\data\rs0`).
2. Start `mongod` with `--replSet rs0 --dbpath C:\data\rs0 --port 27017`.
3. Initialize once with `mongosh --eval "rs.initiate()"`.

---

## Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your real local values (never commit `.env`):

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/event_ticket_booking?replicaSet=rs0
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
ADMIN_NAME=Assessment Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace_with_a_secure_local_password
```

> `CLIENT_URL` supports comma-separated origins (for example `http://localhost:5173,http://localhost:5174`).

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## Running the Project Locally

### 1. Backend Setup & Seed Data
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Edit backend/.env with your MONGODB_URI, JWT_SECRET, and ADMIN_* values
```

Seed the admin account and the 5 sample upcoming movies (with posters and 80-seat theatre layouts):
```powershell
npm run seed:admin
npm run seed:movies
```

Start the backend API server:
```powershell
npm run dev
```
The API runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### 2. Frontend Setup
Open a second terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Endpoints Summary

All routes are prefixed with `/api`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | API health check |
| `POST` | `/auth/register` | Public | Register a standard `user` account |
| `POST` | `/auth/login` | Public | Log in and receive JWT |
| `GET` | `/auth/me` | Authenticated | Get current authenticated user |
| `GET` | `/events` | Public | List upcoming events (paginated, sorted ascending) |
| `GET` | `/events/search` | Public | Search/filter upcoming events (`name`, `venue`, `category`, dates, price range) |
| `GET` | `/events/:id` | Public | Get event details |
| `POST` | `/events` | Admin | Create event (optional `seatConfig` builds seat grid) |
| `PUT` | `/events/:id` | Admin | Update event details |
| `DELETE` | `/events/:id` | Admin | Delete event (`409` if confirmed bookings exist) |
| `POST` | `/events/:id/add-seats` | Admin | Increment `availableSeats` |
| `GET` | `/events/:eventId/seats` | Public | Fetch theatre seat layout, category prices, and live availability |
| `POST` | `/events/:eventId/seats/hold` | Authenticated | Temporarily hold selected seats |
| `DELETE` | `/events/:eventId/seats/hold` | Authenticated | Release the user's temporary seat holds |
| `PUT` | `/events/:eventId/seat-layout` | Admin | Configure theatre layout & pricing (`409` if booked/held seats exist) |
| `PATCH` | `/events/:eventId/seat-pricing` | Admin | Update category prices for future bookings only |
| `POST` | `/events/:id/book` | Authenticated | Legacy quantity-based transactional ticket booking |
| `POST` | `/bookings/confirm` | Authenticated | Confirm booking using valid held seats with server-recalculated total |
| `GET` | `/bookings/me` | Authenticated | View own booking history (newest first, paginated) |
| `POST` | `/bookings/:id/cancel` | Booking Owner | Cancel before event starts & restore seats transactionally |

---

## Running Tests & Verification

### Backend Tests
Backend integration tests use `mongodb-memory-server` (`MongoMemoryReplSet`) strictly as isolated test infrastructure (runtime persistence always uses `MONGODB_URI`), unless `MONGODB_TEST_URI` is set.

```powershell
cd backend
npm test
```

Latest verified run:
- **Test Files:** `15 passed (15)`
- **Tests:** `79 passed (79)` (covering auth, role authorization, event CRUD/search/deletion policy, seat layout generation, hold expiration, concurrent double-booking prevention, transactional confirmation, rollback on failure, dynamic pricing snapshots, and cancellation seat restoration).

### Frontend Tests & Build
```powershell
cd frontend
npm test
npm run build
```

Latest verified run:
- **Test Files:** `4 passed (4)`
- **Tests:** `13 passed (13)` (covering registration/login validation, event search/filters, poster rendering, seat selection/deselection, booked/held states, category pricing, live totals, booking error refresh, confirmation, My Bookings cancellation, and admin controls).
- **Production Build:** `vite build` succeeded cleanly (`dist/`).

---

## Security & Design Trade-offs

- **JWT Persistence (`localStorage`):** Stored under `stagepass_token` in `localStorage` and validated on load via `GET /api/auth/me`. While simple for an SPA, `localStorage` is readable by injected scripts if an XSS vulnerability exists; in production, migrating to `HttpOnly; Secure; SameSite=Strict` cookies with CSRF protection is recommended.
- **Server Authority:** Client-supplied roles, user IDs, ticket prices, totals, and timestamps are always ignored or stripped; the backend computes all prices, holds, and state transitions inside MongoDB transactions.

---

## Screenshots

Run the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) locally and capture screenshots of the live flows (Events Home, Search Filters, Event Details, Interactive Seat Selection, My Bookings, Admin Dashboard, and Validation/Error States) into `docs/screenshots/` before final submission.

---

## My AI Usage

### AI Tools Used
- **Antigravity AI coding assistant** (with image generation for the 5 local movie poster artworks in `frontend/public/posters/`).

### How AI Assisted
- **Planning & Architecture:** Structured the layered backend (`models` → `repositories` → `services` → `controllers` → `routes`), Mongoose transaction helper, and reusable React seat-selection component hierarchy (`SeatLayout`, `SeatRow`, `SeatButton`, `SeatLegend`, `SeatCategoryInfo`, `SeatSelectionSummary`, `BookingSummary`, `BookingConfirmation`).
- **Test-Driven Development:** Helped draft unit and integration test suites (written and run in RED before implementing production modules), including concurrency race tests, hold expiration tests, transaction rollback tests, and React Testing Library interaction tests.
- **Debugging & Troubleshooting:** Identified and fixed `mongodb-memory-server` Windows binary version caching (`8.0.4`), multi-origin CORS configuration (`5173`/`5174`), missing local `.env` setup, and test DOM query scoping.
- **Media & Documentation:** Generated 5 theatrical movie poster artworks in `frontend/public/posters/` and drafted setup and API documentation.

### Suggestions Accepted, Modified, or Rejected
- **Accepted:** Modular Express/Mongoose layering, `session.withTransaction` with conditional atomic updates, Zod input validation with regex escaping, and reusable seat-grid components.
- **Modified:** Adjusted `SeatSelectionPage` to preserve unauthenticated browsing of seat layouts while prompting login when selecting/holding seats, and ensured `Event` price updates only affect `available` seats so confirmed `Booking` price snapshots remain immutable.
- **Safety Corrections Applied:** When MongoDB Atlas credentials were temporarily entered into `backend/.env.example`, moved them to gitignored `backend/.env` and restored `backend/.env.example` to safe placeholders.

### Verification Performed by Developer
- Executed all `79` backend Vitest unit/integration tests and all `13` frontend Vitest + React Testing Library tests plus `vite build` after code changes.
- Seeded MongoDB Atlas with the admin account and 5 sample movies (`seed:admin`, `seed:movies`) and verified live API endpoints (`GET /api/events`, `GET /api/events/:id/seats`, concurrent `POST /seats/hold`, `POST /bookings/confirm`, `GET /api/bookings/me`, `POST /bookings/:id/cancel`) and CORS headers from `http://localhost:5173`.

### Reflection on Benefits and Limitations
- **Benefits:** Accelerated boilerplate scaffolding, edge-case test brainstorming, and consistent REST/React structure while keeping strict TDD discipline.
- **Limitations:** Environment-specific details (local MongoDB binaries, Chrome remote debugging availability, Atlas network/credential handling) still required hands-on local verification and manual security review.
