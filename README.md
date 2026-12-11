# StagePass — Event Ticket Booking System

A responsive, full-stack **Event Ticket Booking System** built incrementally using Test-Driven Development (TDD) for the Incubyte Software Craftsperson Apprentice Assessment.

---

## Project Overview & Features

### Public & Registered User Workflows
- **Browse & Search Upcoming Events:** View upcoming events and movie screenings (including 3 Indian demo movie screenings and 5 additional sample films with posters) sorted chronologically, and filter by event name, venue, category (`movie`, `concert`, `conference`, `sports`, `theatre`, `other`), date range, and price range with pagination.
- **Event Details & E-Commerce Quantity Selector (`[-] 1 [+]`):** View event details (poster image, description, venue & location, language/genre, local date & showtime, duration, ticket price, total theatre capacity, available seats, and already booked seats), and select a ticket quantity from `1` up to the configurable limit (`10` default, capped at available seats) with dynamic estimated pricing.
- **Interactive Theatre Seat Selection (`/showtimes/:showtimeId/seats`):** Clicking **Confirm Booking** navigates to the interactive cinema seating map instead of booking immediately. Users select exact individual seats matching their requested quantity (`X / Y seats selected`) across configurable rows and `left` / `middle` / `right` sections with aisle spacing and dynamic category pricing (`front`, `middle`, `back`, `corner`, `premium`).
- **Temporary Seat Holds & Server-Authoritative Booking Confirmation:** Selecting seats acquires a 5-minute temporary MongoDB hold (`held`), blocks competing users (`409 Conflict`), displays live subtotal + convenience charges, and confirms atomically via **Confirm & Book Tickets** with stored per-seat price snapshots.
- **Preserved Quantity Booking Compatibility:** Legacy `POST /api/events/:id/book` ticket-quantity booking remains fully supported alongside `POST /api/bookings/confirm`.
- **Authentication, My Bookings & Cancellation:** Secure registration (`role: 'user'` enforced server-side), JWT authentication, booking history with seat badges and totals, and owner-only cancellation before the event starts (atomically restoring seat statuses and inventory).

### Admin Dashboard Workflows (`/admin`)
- **Live Overview KPIs (Computed from MongoDB):** Total Events, Total Movies, Total Showtimes, Total Theatre Seats, Available / Booked / Held / Blocked Seats, Total Bookings, Confirmed & Cancelled Bookings, Total Tickets Sold, Seat Occupancy %, and Confirmed Revenue.
- **Event Management:** Create, edit, search/filter, and delete eligible events (`409 Conflict` if confirmed bookings exist), and add seats (`POST /api/events/:id/add-seats`).
- **Seat Management (`Seat Management` tab):** Inspect showtime seating maps, block/unblock eligible `available` seats without modifying confirmed bookings, configure theatre rows/seats/sections/category prices for future bookings, and record audit logs.
- **Booking Management (`Booking Management` tab):** Search by booking ID or customer, filter by event, showtime, status, and date, inspect selected seats/price snapshots, and monitor active temporary seat holds.
- **Analytics & Charts (`Analytics & Charts` tab):** Database-driven daily, weekly, monthly, movie-wise, and showtime-wise bookings, occupancy by showtime, and booking status distribution charts.

### Engineering & Concurrency Guarantees
- Backend is the sole source of truth for authentication, authorization, inventory, booking totals, and statuses.
- Multi-document MongoDB transactions (`session.withTransaction`) paired with conditional atomic updates (`availableSeats >= tickets`) prevent overselling and double cancellations under concurrent requests.
- `helmet`, explicit `CLIENT_URL` CORS allowlist, Zod request validation, escaped regex search filters, and safe error handling.

---

## Technology Stack

- **Backend:** Node.js (v22+ LTS), Express.js (JavaScript, ES modules), MongoDB + Mongoose, Zod, `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`
- **Frontend:** React 19 (JavaScript), Vite, Tailwind CSS v4, React Router v7, native `fetch` client
- **Testing:** Vitest, Supertest, `mongodb-memory-server` (isolated `MongoMemoryReplSet` test infrastructure only), React Testing Library, `@testing-library/user-event`, `jsdom`
- **CI:** GitHub Actions (`.github/workflows/ci.yml`)

---

## Architecture & Folder Structure

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml                 # Automated backend & frontend CI workflow
├── backend/
│   ├── src/
│   │   ├── config/database.js     # MongoDB Mongoose connection
│   │   ├── models/                # User, Event, Showtime, Seat, Booking, AuditLog schemas & indexes
│   │   ├── repositories/          # Data access, atomic seat holds & conditional inventory updates
│   │   ├── services/              # Auth, Event, Seat, Booking, Admin business logic & transactions
│   │   ├── controllers/           # HTTP request/response translation
│   │   ├── routes/                # Express route definitions & middleware wiring
│   │   ├── middleware/            # authenticate, authorizeAdmin, validateRequest, errorHandler
│   │   ├── validators/            # Zod request schemas
│   │   ├── scripts/               # Idempotent seedAdmin.js & seedMovies.js
│   │   ├── utils/                 # ApiError, asyncHandler, runInTransaction
│   │   ├── app.js                 # Express app setup
│   │   └── server.js              # Server entrypoint
│   ├── tests/
│   │   ├── helpers/testDb.js      # Isolated MongoMemoryReplSet test helper
│   │   ├── unit/                  # Pure unit tests
│   │   └── integration/           # Supertest API, transaction & concurrency tests
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
├── frontend/
│   ├── public/posters/            # Local movie poster images (including 3 Indian demo movie posters)
│   ├── src/
│   │   ├── app/                   # App shell & React Router routes
│   │   ├── components/            # Shared UI, QuantitySelector, seats/*, admin/* panels, route guards
│   │   ├── context/               # AuthContext (JWT session persistence via localStorage)
│   │   ├── pages/                 # Events, EventDetails, SeatSelection, Login, Register, MyBookings, AdminDashboard
│   │   ├── services/              # fetch API client & endpoint wrappers
│   │   └── utils/                 # Local timezone date & currency formatters
│   ├── tests/                     # Vitest + React Testing Library interaction tests
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── prompts/                       # AI prompt-history export instructions
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v20+ (tested on Node.js v22.19.0) and **npm**
- **MongoDB** configured as a replica-set-capable deployment:
  - **MongoDB Atlas** (`mongodb+srv://...`, replica set enabled by default), **or**
  - **Local MongoDB replica set (`rs0`)** / Docker single-node replica set (required for multi-document transactions).

---

## Database Setup (Replica Set Requirement)

Booking creation and cancellation modify both `Booking` and `Event` documents inside a MongoDB transaction. Therefore, `MONGODB_URI` must point to a replica-set-capable MongoDB deployment.

### Option A: MongoDB Atlas (Recommended)
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and whitelist your IP address in Network Access.
3. Put your `mongodb+srv://...` connection string in `backend/.env` as `MONGODB_URI` (including a database name like `/event_ticket_booking?retryWrites=true&w=majority`).

### Option B: Local Docker Single-Node Replica Set
```powershell
docker run -d --name mongo-rs -p 27017:27017 mongo:8 --replSet rs0
docker exec -it mongo-rs mongosh --eval "rs.initiate()"
```
Set `MONGODB_URI=mongodb://127.0.0.1:27017/event_ticket_booking?replicaSet=rs0` in `backend/.env`.

---

## Environment Variables

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and replace the placeholder values (never commit `.env`):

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

> `CLIENT_URL` accepts comma-separated origins (e.g., `http://localhost:5173,http://localhost:5174`).

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
VITE_MAX_TICKETS_PER_BOOKING=10
```

---

## Local Development Instructions

### 1. Backend Installation & Startup
```powershell
cd backend
npm install
Copy-Item .env.example .env
# Update backend/.env with your MongoDB URI, JWT_SECRET, and ADMIN_* credentials
```

Seed the admin account and idempotent demo movies + showtime seat layouts (3 Indian movie demo screenings + 5 sample movies):
```powershell
npm run seed:admin
npm run seed:movies
```

Start the backend server:
```powershell
npm run dev
```
Backend runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

### 2. Frontend Installation & Startup
In a separate terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Documentation

All routes are prefixed with `/api`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | API health check |
| `POST` | `/auth/register` | Public | Register standard `user` account |
| `POST` | `/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/auth/me` | Authenticated | Return current authenticated user |
| `GET` | `/events` | Public | List upcoming events (paginated, sorted ascending) |
| `GET` | `/events/search` | Public | Filter upcoming events (`name`, `venue`, `category`, `fromDate`, `toDate`, `minPrice`, `maxPrice`, `page`, `limit`) |
| `GET` | `/events/:id` | Public | Get event details |
| `GET` | `/events/:eventId/showtimes` | Public | List showtimes & seat availability for an event |
| `POST` | `/events` | Admin | Create event (auto-provisions default Showtime & Seat layout) |
| `PUT` | `/events/:id` | Admin | Update event details |
| `DELETE` | `/events/:id` | Admin | Delete eligible event (`409` if confirmed bookings exist) |
| `POST` | `/events/:id/add-seats` | Admin | Add seats (`availableSeats` & `totalSeats` incremented) |
| `GET` | `/showtimes/:showtimeId/seats` | Public (opt. auth) | Get showtime seating layout, category prices, and live statuses (`available`, `held`, `booked`, `blocked`) |
| `POST` | `/showtimes/:showtimeId/seats/hold` | Authenticated | Acquire/extend 5-minute temporary seat hold atomically (`409` if unavailable) |
| `DELETE` | `/showtimes/:showtimeId/seats/hold` | Authenticated | Release the authenticated user's temporary holds |
| `POST` | `/events/:id/book` | Authenticated | Book ticket quantity transactionally (`{ tickets }`, original assignment compatibility) |
| `POST` | `/bookings/confirm` | Authenticated | Confirm seat booking from held seats, recalculate totals server-side, snapshot prices (`{ showtimeId, seatIds, requestedQuantity }`) |
| `GET` | `/bookings/me` | Authenticated | List own bookings (newest first, paginated) |
| `POST` | `/bookings/:id/cancel` | Booking Owner | Cancel before event starts & restore seat statuses + inventory transactionally |
| `GET` | `/admin/dashboard` | Admin | Live DB stats, filtered events, populated bookings, category breakdown, recent activity |
| `GET` | `/admin/seats` | Admin | Inspect showtimes, layout config, seat inventory, and audit logs |
| `PUT` | `/admin/showtimes/:showtimeId/layout` | Admin | Configure rows, seats/row, sections, categories, and category prices |
| `PUT` | `/admin/showtimes/:showtimeId/pricing` | Admin | Update category prices for future unbooked seats |
| `PUT` | `/admin/seats/:seatId/block` | Admin | Block an eligible available seat with audit logging |
| `PUT` | `/admin/seats/:seatId/unblock` | Admin | Unblock a blocked seat with audit logging |
| `GET` | `/admin/bookings` | Admin | Filter/search bookings & inspect active temporary holds |
| `GET` | `/admin/analytics` | Admin | DB-calculated occupancy, status distribution, daily/weekly/monthly/movie-wise/showtime-wise analytics |

---

## Testing Commands & Actual Test Report

### Backend Tests
Backend integration tests use `mongodb-memory-server` (`MongoMemoryReplSet`) strictly as isolated test infrastructure (runtime application persistence uses real MongoDB via `MONGODB_URI`), unless `MONGODB_TEST_URI` is provided.

```powershell
cd backend
npm test
```

Verified result:
- **Test Files:** `17 passed (17)`
- **Tests:** `81 passed (81)` (covering auth registration/login/JWT/admin role, event CRUD/search/totalSeats/deletion guard, transactional ticket quantity booking, interactive showtime seat layouts, 5-minute seat holds/expiry/release, server-side category pricing & snapshots, last-2-seats concurrency protection, rollback hold cleanup, owner-only cancellation + seat restoration, admin seat blocking/pricing/bookings monitoring, and DB-driven analytics).

### Frontend Tests & Build
```powershell
cd frontend
npm test
npm run build
```

Verified result:
- **Test Files:** `6 passed (6)`
- **Tests:** `18 passed (18)` (covering registration/login validation, StagePass homepage hero banner, category shortcuts, simplified 3-field search + collapsible Advanced Filters, 6-option sorting, seat availability indicators/sold-out disabled states, poster rendering, `QuantitySelector` `[-]`/`[+]` bounds & dynamic total navigation to seat selection, `SeatSelectionPage` legend/category prices/exact seat count enforcement/hold-release/confirmation, `MyBookingsPage` cancellation, and `AdminDashboardPage` overview KPIs, Seat Management, Booking Management, and Analytics panels).
- **Production Build:** `vite build` succeeded cleanly (`74 modules transformed`).

---

## Security & Design Trade-offs

- **JWT Storage (`localStorage`):** Stored under `stagepass_token` in `localStorage` and validated on load via `GET /api/auth/me`. While convenient for a decoupled SPA, `localStorage` is exposed if an XSS vulnerability occurs; in production, migrating to `HttpOnly; Secure; SameSite=Strict` cookies with CSRF protection is recommended.
- **Server-Side Authority:** Public registration ignores any client-supplied `role`; booking endpoints derive `user` from the verified JWT and calculate `totalPrice` from the database event price at booking time.

---

## Screenshots

Run the backend (`http://localhost:5000`) and frontend (`http://localhost:5173`) locally and save browser screenshots (Events Home, Search Filters, Event Details with `[-]`/`[+]` Quantity Selector, My Bookings, Admin Dashboard, Login/Register, and Validation Error states) in `docs/screenshots/`.

---

## Git Repository Information

- Newly initialized repository for this assessment (first commit `ff857fa` dated `2026-12-11`).
- Incremental test-first commit history on `master` with required `Co-authored-by: Antigravity <AI@users.noreply.github.com>` trailers on AI-assisted commits.
- Complete AI conversation export instructions live in [prompts/README.md](file:///C:/Users/HP/OneDrive/Desktop/Movie%20Ticket/prompts/README.md).

---

## My AI Usage

### AI Tools Used
- **Antigravity AI coding assistant** (plus generated demonstration movie poster assets stored locally in `frontend/public/posters/`).

### How AI Tools Were Used
- **Planning & Architecture:** Designed the Express/Mongoose layered backend (`models` → `repositories` → `services` → `controllers` → `routes`), transaction boundaries, `Showtime` / `Seat` / `AuditLog` schemas, and modular React UI components (`QuantitySelector`, `SeatLayout`, `SeatSelectionSummary`, `BookingConfirmation`, and Admin `Seat`/`Booking`/`Analytics` panels).
- **TDD Implementation:** Drafted failing unit and integration tests first across authentication, events, quantity booking, interactive seat holds/concurrency/confirmation/cancellation, admin monitoring/analytics, and React Testing Library UI workflows before implementing production code and refactoring.
- **Iterative Scope Alignment:** Preserved 100% of original Incubyte ticket-quantity compatibility (`[-] 1 [+]` selector and `POST /api/events/:id/book`) while wiring clicking `Confirm Booking` into `/showtimes/:showtimeId/seats` and extending the Admin Dashboard with seat management, booking search/filters, active holds, and chart analytics.

### How Generated Code Was Reviewed & Verified
- Reviewed all Mongoose schemas, compound unique indexes (`{ showtime: 1, seatNumber: 1 }`), Zod schemas, conditional atomic updates, transaction handlers, and React components for security and correctness.
- Kept real credentials strictly in gitignored `backend/.env` and clean placeholders in `backend/.env.example`.
- Executed `cd backend; npm test` (**17 files / 81 tests passed**), `cd frontend; npm test` (**6 files / 18 tests passed**), `cd frontend; npm run build` (`vite build`, **74 modules transformed**), idempotent `npm run seed:movies`, and live localhost E2E verification (`http://localhost:5000` + `http://localhost:5173` against MongoDB Atlas) covering concurrent seat holds (`409 Conflict`), server price calculation, booking confirmation, seat restoration on cancel, legacy `POST /api/events/:id/book`, and admin seat block/unblock/bookings/analytics.

### Impact on Development Workflow
- Accelerated boilerplate, test case brainstorming, and documentation while keeping strict TDD discipline and manual verification at every stage.
