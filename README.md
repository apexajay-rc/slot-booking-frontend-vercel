# FSD-02 — Slot Booking Management System

A full-stack slot booking application for creating time-based availability, preventing scheduling conflicts, and recording reservations in PostgreSQL. The frontend provides separate USER and MANAGER workflows and communicates with the Spring Boot backend through authenticated REST APIs.

## Repositories and deployment

| Component | Source repository | Deployment |
|---|---|---|
| Frontend | `https://github.com/apexajay-rc/slot-booking-frontend` (create this repository and push this project) | `https://apexajay-rc.github.io/slot-booking-frontend/` (available after GitHub Pages deployment succeeds) |
| Backend | [apexajay-rc/slot-booking-system](https://github.com/apexajay-rc/slot-booking-system) | [https://slot-booking-system-13sy.onrender.com](https://slot-booking-system-13sy.onrender.com) |

Backend health endpoint: [https://slot-booking-system-13sy.onrender.com/actuator/health](https://slot-booking-system-13sy.onrender.com/actuator/health)

**Submission note:** The backend URL above is the URL supplied for the backend submission. The frontend GitHub repository and GitHub Pages URL become valid only after you create the repository, push this project, enable Pages with **GitHub Actions**, and confirm a successful deployment in the Actions tab.

## User roles and permissions

### USER
- Register and log in.
- View upcoming slots and current availability.
- Book an available slot.
- View personal booking history and booking status.

### MANAGER
- Log in using the manager account provisioned by the backend.
- Create time-based slots for resources.
- Block and unblock unbooked slots.
- View all bookings and the associated user details.

Registration always creates a USER account. A client cannot promote itself to MANAGER. The frontend hides manager-only controls for USER accounts, while Spring Security and method-level authorization enforce permissions on the backend.

## Functional and business rules

- All slots and bookings are persisted by the backend in PostgreSQL; the frontend does not use mock or in-memory booking data.
- Slot availability is fetched dynamically from the backend.
- A USER can book only an available, future slot.
- A MANAGER cannot block a slot that has already been booked.
- Overlapping time slots for the same resource are rejected by a PostgreSQL GiST exclusion constraint.
- Time intervals use the half-open `[start, end)` convention: adjacent slots are allowed, but intersecting slots are rejected.
- A unique database constraint on `bookings.slot_id`, together with pessimistic row locking, protects a slot from duplicate bookings under concurrent requests.

## Technology stack

**Frontend:** React 18, Vite 5, JavaScript, CSS, Fetch API.

**Backend:** Java 21, Spring Boot 3.4, Spring Web, Spring Security, Spring Data JPA, Hibernate, JWT (JJWT), Jakarta Validation, Springdoc OpenAPI, Maven.

**Database and deployment:** PostgreSQL 16, Flyway, Docker, Docker Compose, Render (backend), GitHub Pages (frontend).

## Architecture

```text
Browser (React + Vite)
        |
        | HTTPS + Authorization: Bearer <JWT>
        v
Spring Boot REST API
  |-- Authentication and role authorization
  |-- Slot management and availability
  |-- Booking and transaction handling
        |
        v
PostgreSQL
  |-- app_users
  |-- slots
  |-- bookings
  |-- overlap exclusion constraint
```

## Database schema

| Table | Main data | Purpose |
|---|---|---|
| `app_users` | `id`, `full_name`, `email`, `password_hash`, `role`, `created_at` | Account identity, BCrypt password hash, and role (`USER` or `MANAGER`). |
| `slots` | `id`, `resource_name`, `resource_key`, `start_time`, `end_time`, `status`, `created_by`, `created_at` | Resource availability and the manager who created each slot. |
| `bookings` | `id`, `slot_id`, `user_id`, `status`, `booked_at` | Reservation, booking owner, status, and booking time. `slot_id` is unique. |

Flyway creates and versions the schema. Hibernate uses `ddl-auto: validate` rather than modifying the production schema automatically. The backend repository contains the migration script `src/main/resources/db/migration/V1__initial_schema.sql`.

## API endpoints

All protected endpoints require `Authorization: Bearer <accessToken>`.

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a USER and return a JWT. |
| `POST` | `/api/auth/login` | Public | Authenticate USER or MANAGER and return a JWT. |
| `GET` | `/api/slots?availableOnly=false` | USER, MANAGER | List upcoming slots and availability. |
| `POST` | `/api/slots` | MANAGER | Create a slot. |
| `PATCH` | `/api/slots/{id}/block` | MANAGER | Block an unbooked slot. |
| `PATCH` | `/api/slots/{id}/unblock` | MANAGER | Unblock a slot. |
| `POST` | `/api/bookings/{slotId}` | USER | Book an available slot. |
| `GET` | `/api/bookings/me` | USER | List the caller's booking history. |
| `GET` | `/api/manager/bookings` | MANAGER | List all bookings. |

## Run the frontend locally

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`. The default API URL is `https://slot-booking-system-13sy.onrender.com`. To use another backend, edit `VITE_API_BASE_URL` in `.env.local`.

Create a production build with:

```bash
npm run build
npm run preview
```

## Run the backend locally

The backend source and complete backend-specific instructions are in [the backend repository](https://github.com/apexajay-rc/slot-booking-system). With Docker and Docker Compose installed:

```bash
cp .env.example .env
# Edit .env and set strong DB_PASSWORD, JWT_SECRET, MANAGER_EMAIL,
# and MANAGER_PASSWORD values. Never commit .env.
docker compose up --build -d
```

The backend API listens on `http://localhost:8080`; Swagger UI is available at `http://localhost:8080/swagger-ui/index.html`. The backend README documents the environment variables and the non-Docker Maven workflow.

## Deploy the frontend to GitHub Pages

The project includes `.github/workflows/deploy.yml`. It builds the Vite application and deploys the generated `dist/` directory whenever code is pushed to `main`.

1. Create a **public** GitHub repository named `slot-booking-frontend` under `apexajay-rc`.
2. Push the contents of this project folder to the repository root. `package.json`, `src/`, and `.github/` must be at the root, not nested inside another `slot-booking-frontend` directory.
3. Open the new repository's **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. Open **Actions** and wait for `Build and deploy frontend to GitHub Pages` to complete successfully.
6. Verify the site at `https://apexajay-rc.github.io/slot-booking-frontend/` before submitting it to the evaluator.

The Vite configuration uses `/slot-booking-frontend/` as the GitHub Pages base path. If you choose a different repository name, update `base` in `vite.config.js` accordingly.

## Configuration and security notes

- `VITE_API_BASE_URL` is a public frontend configuration value. Never put `JWT_SECRET`, database credentials, or the manager password in frontend environment variables.
- Manager credentials are configured on the backend host through environment variables and are not stored in this repository.
- The browser stores the issued access token and basic session display information so the authenticated session can survive a page refresh. The backend remains authoritative for role checks and data access.
- The backend currently allows cross-origin requests; for a production hardening pass, restrict CORS to the deployed frontend origin once its final URL is known.
- If the Render backend is idle, its first request may take longer while the service wakes up. The UI displays an error and allows the user to retry.
