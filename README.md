# Event Ticket Booking System

A full-stack Event Ticket Booking System built incrementally using Test-Driven Development (TDD) with Node.js, Express.js (ES modules), MongoDB/Mongoose, React.js, and Tailwind CSS.

> **Status:** Phase 1 complete (Repository & Backend Test Foundation). Authentication, event management, booking workflows, and the React frontend will be added in subsequent phases.

## Technology Stack

- **Runtime:** Node.js (v22+ LTS)
- **Backend:** Express.js (JavaScript, ES modules)
- **Database:** MongoDB with Mongoose (replica set required for transactions)
- **Validation & Security:** Zod, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`
- **Backend Testing:** Vitest & Supertest
- **Frontend (upcoming):** React.js (Vite), Tailwind CSS, React Router, Vitest + React Testing Library

## Current Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   │   └── integration/
│   │       └── health.test.js
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** (v20+ or v22+ LTS) and **npm**
- **MongoDB** (v7+ or v8+) configured as a replica set (or a MongoDB Atlas cluster), required for multi-document ACID transactions during booking and cancellation
- **Git**

## Database Setup (Local MongoDB Replica Set)

MongoDB multi-document transactions require a replica-set-capable deployment.

### Option A: Local MongoDB Single-Node Replica Set (Windows)

1. Ensure MongoDB Server is installed (e.g., `C:\Program Files\MongoDB\Server\8.2\bin`).
2. Create a data directory, e.g., `C:\data\rs0`:
   ```powershell
   New-Item -ItemType Directory -Force -Path C:\data\rs0
   ```
3. Start `mongod` with `--replSet rs0`:
   ```powershell
   & "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe" --replSet rs0 --dbpath C:\data\rs0 --port 27017
   ```
   *(Or add `replication:\n  replSetName: "rs0"` to your `mongod.cfg` and restart the MongoDB Windows service.)*
4. Initialize the replica set once using `mongosh`:
   ```powershell
   mongosh --eval "rs.initiate()"
   ```
5. Verify replica set status:
   ```powershell
   mongosh --eval "rs.status().ok"
   ```

### Option B: Docker Single-Node Replica Set

```powershell
docker run -d --name mongo-rs -p 27017:27017 mongo:8 --replSet rs0
docker exec -it mongo-rs mongosh --eval "rs.initiate()"
```

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and replace the placeholder values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/event_ticket_booking
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
ADMIN_NAME=Assessment Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace_with_a_secure_local_password
```

> If your local replica set requires an explicit replica set query parameter, use `mongodb://127.0.0.1:27017/event_ticket_booking?replicaSet=rs0`.

## Running Locally (Current Phase)

### Backend

1. Navigate to the backend directory and install dependencies:
   ```powershell
   cd backend
   npm install
   ```
2. Create your environment file:
   ```powershell
   Copy-Item .env.example .env
   ```
3. Start the backend server:
   ```powershell
   npm run dev
   ```
   The server starts on `http://localhost:5000` (health check: `GET /api/health`).

4. Run backend tests:
   ```powershell
   npm test
   ```

## My AI Usage

*(To be completed thoroughly as phases progress; currently using Antigravity AI assistant for Phase 0 inspection and Phase 1 repository/test-runner scaffolding, verified manually via local test runs.)*
