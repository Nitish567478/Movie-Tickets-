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
- **Authentication, Route Guards & Cancellation:** Secure registration (`role: 'user'` enforced server-side) and login with `bcryptjs` password hashing and JWT verification; authenticated users and admins are automatically redirected away from `/login` and `/register` until they log out. Customers can view personal booking history (`My Bookings`, hidden from admin navigation) and cancel eligible bookings before the event starts in a MongoDB transaction.

### Admin Dashboard Workflows (`/admin`)
- **Independent Admin Control Center:** A responsive navy, ivory, slate, and coral workspace with a collapsible desktop/mobile sidebar toggle and clean navigation for overview, events, seats, bookings, users, analytics, and settings. Customer navigation (`My Bookings`) is hidden for admin users and not shown in the admin workspace.
- **Overview:** MongoDB-backed event, booking, ticket, and availability summaries with recent booking/activity lists. Revenue and payment analytics are intentionally not displayed.
- **Event Management:** Create, edit, search/filter, delete eligible events (`409 Conflict` if confirmed bookings exist), add seats, publish/unpublish events, and upload PNG/JPEG/WebP posters (5 MB maximum). New events are published by default. Draft events are hidden from public listings and booking APIs.
- **Seat Management:** Inspect showtime seating maps, block/unblock eligible available seats without modifying confirmed bookings, configure theatre rows/seats/sections/category prices for future bookings, and record audit logs.
- **Booking Management:** Search/filter bookings by booking ID or customer, event, showtime, status, and date; inspect seat and ticket details; monitor active temporary holds. Booking totals and payment data are not presented in admin analytics.
- **User Management:** Search/filter customer and admin accounts, inspect safe account profiles and booking history, and deactivate/reactivate customer accounts. Password hashes are never returned; administrators cannot deactivate admin accounts.
- **Analytics:** Date-filtered database metrics for event/user/booking counts, registration trends, most active users, ticket volume, booking status, and showtime occupancy. No revenue or payment analytics are shown.

Uploaded poster files are stored under the backend `UPLOAD_DIR` (default `backend/uploads/`) and served from `PUBLIC_API_URL/uploads/`. The directory is gitignored; production deployments should mount persistent storage or replace local disk storage with an appropriate object-storage service.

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
PUBLIC_API_URL=http://localhost:5000
UPLOAD_DIR=uploads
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

If startup reports `EADDRINUSE` on port 5000, an existing process is already
listening there. Check its owner before stopping anything:
```powershell
Get-NetTCPConnection -LocalPort 5000 -State Listen |
  Select-Object LocalAddress, LocalPort, OwningProcess
Get-Process -Id <PID>
```
Either reuse the running backend, or set a free `PORT` in `backend/.env` and
update `VITE_API_BASE_URL` in `frontend/.env` to
`http://localhost:<PORT>/api`, then restart both development servers.

### 2. Frontend Installation & Startup
In a separate terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open `http://localhost:5173` in your browser.

### 3. Render Cloud Deployment (Backend)
- **Live Public Backend URL:** `https://movie-tickets-1.onrender.com` (health check: `https://movie-tickets-1.onrender.com/api/health`)
- Configuration in [render.yaml](./render.yaml):
  1. **Root Directory:** `backend`
  2. **Build Command:** `npm install`
  3. **Start Command:** `npm start` (do **not** use `npm run dev` in production, as `node --watch` waits on file changes instead of exiting on startup errors)
  4. **MongoDB Atlas Network Access:** Allow Render outbound connections (`0.0.0.0/0`) in Atlas **Security -> Network Access**.
  5. **Environment Variables:** Set `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, and `PUBLIC_API_URL=https://movie-tickets-1.onrender.com` (with `RENDER_EXTERNAL_URL` supported automatically as fallback). The server binds explicitly to `0.0.0.0:${PORT}` and frontend production builds (`vite build`) default `VITE_API_BASE_URL` to `https://movie-tickets-1.onrender.com/api`.

### 4. Vercel Cloud Deployment (Frontend)
- **Live Frontend URL:** `https://movie-tickets-frontend-ruddy.vercel.app`
- Root [vercel.json](./vercel.json) configures Vercel to install & build inside `frontend/`, publish `frontend/dist`, and rewrite all client-side React Router routes to `/index.html` (`frontend/vercel.json` is also included if Root Directory is set to `frontend`).
- Production builds default API requests to `https://movie-tickets-1.onrender.com/api` (or override via `VITE_API_BASE_URL` in Vercel Environment Variables).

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
| `PATCH` | `/admin/events/:eventId/status` | Admin | Publish or unpublish an event (`published` or `draft`) |
| `POST` | `/admin/events/:eventId/poster` | Admin | Upload a PNG/JPEG/WebP poster (maximum 5 MB; multipart field `poster`) |
| `GET` | `/admin/seats` | Admin | Inspect showtimes, layout config, seat inventory, and audit logs |
| `PUT` | `/admin/showtimes/:showtimeId/layout` | Admin | Configure rows, seats/row, sections, categories, and category prices |
| `PUT` | `/admin/showtimes/:showtimeId/pricing` | Admin | Update category prices for future unbooked seats |
| `PUT` | `/admin/seats/:seatId/block` | Admin | Block an eligible available seat with audit logging |
| `PUT` | `/admin/seats/:seatId/unblock` | Admin | Unblock a blocked seat with audit logging |
| `GET` | `/admin/bookings` | Admin | Filter/search bookings & inspect active temporary holds |
| `GET` | `/admin/users` | Admin | Search/filter safe user records and account counts |
| `GET` | `/admin/users/:userId` | Admin | Inspect a safe profile and booking history |
| `PATCH` | `/admin/users/:userId/status` | Admin | Activate/deactivate a customer account |
| `GET` | `/admin/analytics` | Admin | Date-filtered user growth, activity, booking-volume, and occupancy analytics; no revenue/payment metrics |
| `GET` | `/admin/settings` | Admin | Retrieve persistent platform booking settings and admin profile |
| `PUT` | `/admin/settings` | Admin | Update platform settings (`maxTicketsPerBooking`, `seatHoldDurationMinutes`, `defaultEventVisibility`, `allowNewRegistrations`) and admin profile/password |

---

## Testing Commands & Actual Test Report

### Backend Tests
Backend integration tests use `mongodb-memory-server` (`MongoMemoryReplSet`) strictly as isolated test infrastructure (runtime application persistence uses real MongoDB via `MONGODB_URI`), unless `MONGODB_TEST_URI` is provided.

```powershell
cd backend
npm test
```

Verified result:
- **Test Files:** `19 passed (19)`
- **Tests:** `89 passed (89)` (covering auth registration/login/JWT/admin role, database & CORS configuration, event CRUD/search/publishing/poster uploads/deletion guard, transactional ticket quantity booking, interactive showtime seat layouts, 5-minute seat holds/expiry/release, server-side category pricing & snapshots, last-2-seats concurrency protection, rollback hold cleanup, owner-only cancellation + seat restoration, and admin user/seat/booking/analytics/settings workflows).

### Frontend Tests & Build
```powershell
cd frontend
npm test
npm run build
```

Verified result:
- **Test Files:** `7 passed (7)`
- **Tests:** `32 passed (32)` (covering registration/login validation, password visibility toggle, authenticated `/login` & `/register` redirect guard until logout, Experience Atlas carousel controls and keyboard navigation, event search/category/date/price filters, sorting, seat availability, booking and cancellation, seat selection, and admin workflows including collapsible sidebar toggle, hidden `My Bookings` for admin, interactive Settings updates, publishing, poster upload, user status, and date-filtered analytics).
- **Production Build:** `vite build` succeeded (`80 modules transformed`).
- **Live UI verification:** Localhost event search and category filtering returned
  API-backed results; carousel images loaded; desktop, tablet, and mobile
  layouts had no horizontal overflow.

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
- AI conversation export instructions live in [prompts/README.md](./prompts/README.md).

---

## My AI Usage

### AI Tools Used
- **Antigravity AI coding assistant** for the earlier full-stack implementation.
- **Copilot SDK in VS Code** for later authentication and Experience Atlas UI
  refinements and verification.
- Generated demonstration movie-poster assets stored locally in
  `frontend/public/posters/`.

### How AI Tools Were Used
- **Planning & Architecture:** Designed the Express/Mongoose layered backend (`models` → `repositories` → `services` → `controllers` → `routes`), transaction boundaries, `Showtime` / `Seat` / `AuditLog` schemas, and modular React UI components (`QuantitySelector`, `SeatLayout`, `SeatSelectionSummary`, `BookingConfirmation`, and Admin `Seat`/`Booking`/`Analytics` panels).
- **TDD Implementation:** Drafted failing unit and integration tests first across authentication, events, quantity booking, interactive seat holds/concurrency/confirmation/cancellation, admin monitoring/analytics, and React Testing Library UI workflows before implementing production code and refactoring.
- **Iterative Scope Alignment:** Preserved 100% of original Incubyte ticket-quantity compatibility (`[-] 1 [+]` selector and `POST /api/events/:id/book`) while wiring clicking `Confirm Booking` into `/showtimes/:showtimeId/seats` and extending the Admin Dashboard with seat management, booking search/filters, active holds, and chart analytics.
- **StagePass Visual Refinement:** Implemented the Experience Atlas homepage
  direction with an accessible autoplay carousel, responsive event discovery,
  category shortcuts, and updated event cards while preserving the existing
  API, filtering, booking, and authentication behavior.
- **Admin Control Center:** Added a dedicated responsive admin shell, isolated event/seat/booking/user workspaces, database-backed account and activity controls, event publishing, and validated local poster uploads. Revenue/payment analytics were excluded as requested; focused API/UI tests and a production build verify the changes.

### How Generated Code Was Reviewed & Verified
- Reviewed all Mongoose schemas, compound unique indexes (`{ showtime: 1, seatNumber: 1 }`), Zod schemas, conditional atomic updates, transaction handlers, and React components for security and correctness.
- Kept real credentials strictly in gitignored `backend/.env` and clean placeholders in `backend/.env.example`.
- Executed the latest backend and frontend suites (**19 files / 89 backend tests; 7 files / 32 frontend tests**) and the frontend production build (`80 modules transformed`). Previous local E2E verification covered booking/cancellation and seat availability; the admin changes were additionally exercised through API integration and React tests.

### Impact on Development Workflow
- Accelerated boilerplate, test case brainstorming, and documentation while keeping strict TDD discipline and manual verification at every stage.
