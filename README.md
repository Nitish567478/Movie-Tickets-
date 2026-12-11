# StagePass — Event Ticket Booking System

A responsive, full-stack **Event Ticket Booking System** built incrementally using Test-Driven Development (TDD) for the Incubyte Software Craftsperson Apprentice Assessment.

---

## Project Overview & Features

### Public & Registered User Workflows
- **Browse & Search Upcoming Events:** View upcoming events and movie screenings sorted chronologically, and filter by event name, venue, category (`movie`, `concert`, `conference`, `sports`, `theatre`, `other`), date range, and price range with pagination.
- **Event Details & E-Commerce Quantity Selector (`[-] 1 [+]`):** View event details (poster image, description, venue, local date & showtime, duration, ticket price, total/available seats), select a ticket quantity from `1` up to the configurable limit (`10` default, capped at available seats), see the dynamic estimated total, and confirm bookings atomically.
- **Authentication & Route Protection:** Secure registration (`role: 'user'` enforced server-side) and login with `bcryptjs` password hashing and JWT verification against MongoDB on protected routes.
- **My Bookings & Cancellation:** View personal booking history (confirmed & cancelled, newest first) and cancel eligible bookings before the event starts, restoring seats once in a MongoDB transaction.

### Admin Dashboard Workflows (`/admin`)
- **Live Overview KPIs (Computed from MongoDB):** Total Events, Upcoming Events, Total Bookings, Confirmed Bookings, Cancelled Bookings, Total Tickets Sold, Available Tickets, and Confirmed Revenue, plus status & category distribution bars.
- **Event Management:** Create, edit, search/filter, and delete eligible events (`409 Conflict` if confirmed bookings exist), and add seats to events (`POST /api/events/:id/add-seats`, updating both `availableSeats` and `totalSeats`).
- **Booking Management & Recent Activity:** Inspect customer details, event info, ticket quantities, totals, statuses, and chronological activity (new events, bookings, cancellations, and inventory updates).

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
│   │   ├── models/                # User, Event, Booking schemas & indexes
│   │   ├── repositories/          # Data access & conditional atomic updates
│   │   ├── services/              # Auth, Event, Booking, Admin business logic & transactions
│   │   ├── controllers/           # HTTP request/response translation
│   │   ├── routes/                # Express route definitions & middleware wiring
│   │   ├── middleware/            # authenticate, authorizeAdmin, validateRequest, errorHandler
│   │   ├── validators/            # Zod request schemas
│   │   ├── scripts/               # seedAdmin.js & seedMovies.js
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
│   ├── public/posters/            # Local movie poster images
│   ├── src/
│   │   ├── app/                   # App shell & React Router routes
│   │   ├── components/            # Header, EventCard, SearchFilters, QuantitySelector, route guards
│   │   ├── context/               # AuthContext (JWT session persistence via localStorage)
│   │   ├── pages/                 # Events, EventDetails, Login, Register, MyBookings, AdminDashboard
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

Seed the admin account and 5 sample upcoming movies:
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
| `POST` | `/events` | Admin | Create event |
| `PUT` | `/events/:id` | Admin | Update event details |
| `DELETE` | `/events/:id` | Admin | Delete eligible event (`409` if confirmed bookings exist) |
| `POST` | `/events/:id/add-seats` | Admin | Add seats (`availableSeats` & `totalSeats` incremented) |
| `POST` | `/events/:id/book` | Authenticated | Book ticket quantity transactionally (`{ tickets }`) |
| `GET` | `/bookings/me` | Authenticated | List own bookings (newest first, paginated) |
| `POST` | `/bookings/:id/cancel` | Booking Owner | Cancel before event starts & restore seats transactionally |
| `GET` | `/admin/dashboard` | Admin | Live DB stats, filtered events, populated bookings, category breakdown, recent activity |

---

## Testing Commands & Actual Test Report

### Backend Tests
Backend integration tests use `mongodb-memory-server` (`MongoMemoryReplSet`) strictly as isolated test infrastructure (runtime application persistence uses real MongoDB via `MONGODB_URI`), unless `MONGODB_TEST_URI` is provided.

```powershell
cd backend
npm test
```

Verified result:
- **Test Files:** `14 passed (14)`
- **Tests:** `70 passed (70)` (covering auth registration/login/JWT/admin role, event CRUD/search/totalSeats/deletion guard, transactional ticket booking, concurrency/rollback, price snapshot immutability, owner-only cancellation, and Admin Dashboard analytics).

### Frontend Tests & Build
```powershell
cd frontend
npm test
npm run build
```

Verified result:
- **Test Files:** `4 passed (4)`
- **Tests:** `10 passed (10)` (covering registration/login validation, event search/filters, poster rendering, `QuantitySelector` `[-]`/`[+]` bounds & dynamic total, booking confirmation, `MyBookingsPage` cancellation, and `AdminDashboardPage` stats/bookings/activity/event creation/add-seats).
- **Production Build:** `vite build` succeeded cleanly (`62 modules transformed`).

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
- **Antigravity AI coding assistant** (plus image generation for the 5 movie poster assets in `frontend/public/posters/`).

### How AI Tools Were Used
- **Planning & Architecture:** Designed the Express/Mongoose layered backend (`models` → `repositories` → `services` → `controllers` → `routes`), transaction boundaries, and modular React UI components (`QuantitySelector`, `SearchFilters`, `EventCard`, `AdminDashboardPage`).
- **TDD Implementation:** Drafted failing unit and integration tests before implementing production code across authentication, events, transactional booking/cancellation, admin analytics, and React Testing Library UI interactions.
- **Scope Alignment & Refactoring:** When an intermediate turn explored a physical seat-map UI (`A1`, `B2`), inspected the codebase against the original Incubyte specification and removed the conflicting seat-map bloat in favor of the clean E-commerce `[-] 1 [+]` Ticket Quantity Selector and real-DB Admin Dashboard.

### How Generated Code Was Reviewed & Verified
- Reviewed all models, Zod schemas, atomic conditional updates, and React components for security (role enforcement, regex escaping, server-side totals, credential handling).
- Moved Atlas credentials into gitignored `backend/.env` and restored `backend/.env.example` to safe placeholders.
- Executed `cd backend; npm test` (**70/70 passed**), `cd frontend; npm test; npm run build` (**10/10 passed**, clean build), and verified live endpoints on `http://localhost:5000` against MongoDB Atlas.

### Impact on Development Workflow
- Accelerated boilerplate, test case brainstorming, and documentation while keeping strict TDD discipline and manual verification at every stage.
