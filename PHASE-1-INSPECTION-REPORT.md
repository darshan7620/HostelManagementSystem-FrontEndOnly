# Phase 1 — Inspection and Migration Baseline

**Project:** Hostel Management System
**Repository root:** `D:\HostelManagementWithJava-main\hostel-management-system-project\hostel-management-system`
**Inspection date:** 2026-12-03
**Mode:** Read-only inspection. No source, database, dependency, git, or configuration changes were made. The only file created is this report.

---

## 1. Executive Summary

The project is a small three-tier hostel administration application with five business modules plus receptionist authentication:

1. Student Management
2. Room Allocation
3. Mess Attendance & Billing
4. Fee & Payment Management
5. Reports

The frontend is **already React 18 + Vite 6** and uses React Router 7 and Axios. The backend is **Spring Boot 3.2.5 / Java 17** with Spring Data JPA, Spring Security, JWT, and MySQL. All business logic currently lives in the backend; the frontend is a thin CRUD client.

**Key migration finding:** the requested target stack ("React + Vite + Local Storage") differs from the current stack only in the persistence/API layer. Vite is already in place. Migration work is therefore primarily:

- replacing `axios`/HTTP calls with an in-browser repository layer over `localStorage`,
- reimplementing backend business rules and validation in JS,
- replacing JWT/receptionist authentication with a local-only session/auth store,
- removing the Spring Boot and MySQL runtime dependency once parity is verified.

There is exactly **one uncommitted change** in the working tree: a local database configuration edit in `backend-spring/src/main/resources/application.properties`. It must not be discarded.

Two notable repository-hygiene risks were found:

- **217 Eclipse `.metadata` files (~11.7 MB) are committed to git**, mixed in with real source.
- The database name is inconsistent across configuration and scripts (`hostelManagement` in the modified local config vs. `hostel_db` in schema, seed, and docs).

---

## 2. Git Baseline and Existing Work

### 2.1 Branch and HEAD

| Item | Value |
|---|---|
| Current branch | `master` |
| Tracking | `origin/master` (same commit) |
| HEAD | `8299258d4b94dd432b43e8a15a6bab0beba39ce6` |
| HEAD subject | `backend project added` |
| Remotes | `origin` = `master` |

Recent history:

```
8299258 backend project added
c41ef92 database design added
d02eaf5 front end part done
```

### 2.2 Working tree state

| Category | State |
|---|---|
| Staged changes | **None** |
| Modified (unstaged) | **1 file** |
| Untracked files | **None** |
| Deleted files | **None** |

Modified file:

```
 M backend-spring/src/main/resources/application.properties
```

Diff summary: 3 lines changed (3 insertions, 3 deletions).

````diff
-spring.datasource.url=jdbc:mysql://${DB_HOST:localhost}:${DB_PORT:3306}/${DB_NAME:hostel_db}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
-spring.datasource.username=${DB_USER:root}
-spring.datasource.password=${DB_PASSWORD:root}
+spring.datasource.url=jdbc:mysql://localhost:3306/hostelManagement
+spring.datasource.username=root
+spring.datasource.password=root
````

**Interpretation:** this is a local-development override that hardcodes credentials and points at a database named `hostelManagement` instead of the documented `hostel_db`. It is the only uncommitted user work and must be preserved. It also introduces a config/documentation mismatch (see §12).

### 2.3 Tracked/ignored inventory

- **300 tracked files** total.
- `backend-spring/.metadata/` contains **217 tracked files** (~11.7 MB) of Eclipse workspace state.
- Ignored and absent from git: `frontend/node_modules/`, `backend-spring/target/`, `backend-spring/.settings/`, `.classpath`, `.project`, and `.env` files.
- `backend-spring/.metadata` is **not** ignored as a whole; only nested `.settings/` directories are excluded by `backend-spring/.gitignore`.
- No tests exist (`backend-spring/src/test` does not exist).

### 2.4 Preservation constraints for later phases

- Do not reset, stash, clean, checkout, or overwrite the modified `application.properties`.
- Do not delete `frontend/node_modules/`, `backend-spring/target/`, database scripts, or backups.
- Do not alter the committed `.metadata` history in Phase 1. Its cleanup should be a separate, explicitly approved change.

---

## 3. Project Architecture and Directory Structure

### 3.1 Runtime architecture (current)

```
Browser (React SPA, Vite :5173)
        │  Axios HTTP + Bearer JWT
        ▼
Spring Boot REST API (:8000), stateless JWT filter
        │  Spring Data JPA / Hibernate
        ▼
MySQL 8 (:3306), database name depends on config
```

- Vite dev server proxies `/api` to `http://localhost:8000`.
- Production build is a static SPA; no backend serving of the frontend is configured.
- CORS allows only `http://localhost:5173` and `http://127.0.0.1:5173`.
- The docs mention a legacy Python FastAPI backend in `../backend/`, but **no `backend/` directory exists** in this repository. References are stale.

### 3.2 Source tree (excluding generated/vendor content)

```
hostel-management-system/
├── .gitignore
├── README.md
├── SETUP_AND_RUN.md
├── PHASE-1-INSPECTION-REPORT.md      ← this report
├── backend-spring/
│   ├── pom.xml
│   ├── README.md
│   ├── .env.example
│   ├── .gitignore
│   └── src/main/
│       ├── java/com/hostel/management/
│       │   ├── HostelManagementApplication.java
│       │   ├── config/SecurityConfig.java
│       │   ├── security/JwtAuthFilter.java
│       │   ├── controller/
│       │   │   ├── AuthController.java
│       │   │   ├── StudentController.java
│       │   │   ├── RoomController.java
│       │   │   ├── MessController.java
│       │   │   ├── FeeController.java
│       │   │   ├── ReportController.java
│       │   │   └── RootController.java
│       │   ├── service/
│       │   │   ├── AuthService.java
│       │   │   ├── JwtService.java
│       │   │   ├── FeeService.java
│       │   │   ├── FeeHelperService.java
│       │   │   └── MessBillingService.java
│       │   ├── dto/
│       │   │   ├── AuthDtos.java
│       │   │   ├── FeeDtos.java
│       │   │   ├── MessAttendanceRequest.java
│       │   │   └── MessBillResponse.java
│       │   ├── entity/
│       │   │   ├── Student.java, Room.java, RoomAllocation.java
│       │   │   ├── Receptionist.java
│       │   │   ├── FeeRecord.java, Payment.java
│       │   │   ├── MessAttendance.java, MealPlan.java
│       │   │   └── FeeStatus.java, FeeType.java, MealType.java, RoomStatus.java
│       │   ├── repository/  (8 Spring Data JPA interfaces)
│       │   └── exception/
│       │       ├── BadRequestException.java
│       │       ├── ResourceNotFoundException.java
│       │       └── GlobalExceptionHandler.java
│       └── resources/application.properties
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   └── receptionists.sql
└── frontend/
    ├── package.json, package-lock.json
    ├── vite.config.js
    ├── index.html
    ├── .env.example
    ├── public/images/gallery/  (6 JPG images)
    └── src/
        ├── main.jsx, App.jsx, index.css
        ├── api/client.js
        ├── utils/apiError.js
        ├── context/AuthContext.jsx
        ├── components/ProtectedRoute.jsx
        ├── components/DashboardLayout.jsx
        └── pages/
            ├── Auth/LoginPage.jsx, SignupPage.jsx, Auth.css
            ├── Home/HomePage.jsx, HomePage.css
            ├── Students/StudentsPage.jsx
            ├── Rooms/RoomsPage.jsx
            ├── Mess/MessPage.jsx
            ├── Fees/FeesPage.jsx
            └── Reports/ReportsPage.jsx
```

The `/frontend/package-lock.json` contains installed versions newer than the semver ranges in `package.json`; see §4.

---

## 4. Technology Versions

### 4.1 Frontend

| Item | Declared | Installed / observed |
|---|---|---|
| React | `^18.3.1` | `18.3.1` |
| React DOM | `^18.3.1` | `18.3.1` |
| React Router DOM | `^7.1.1` | `7.15.1` |
| Axios | `^1.7.9` | `1.16.1` |
| Vite | `^6.0.5` | `6.4.2` |
| `@vitejs/plugin-react` | `^4.3.4` | (locked) |
| Build tool | — | **Vite 6** (already adopted) |
| Package manager | — | npm (`package-lock.json`) |
| Local Node/npm | — | Node `v24.17.0`, npm `11.13.0` |
| UI framework/library | — | **None** (plain CSS, no Tailwind/Bootstrap/MUI) |
| Icons | — | Emoji only |
| State management | — | React Context + local component state |
| HTTP client | — | Axios with interceptors |
| Forms | — | Native React controlled forms; no form library |
| Tables | — | Plain HTML `<table>` |
| Charts | — | None |
| Tests | — | None configured |

### 4.2 Backend

| Item | Version |
|---|---|
| Java target | **17** (`<java.version>17</java.version>`) |
| Local JDK | 21.0.12 (compatible) |
| Spring Boot | **3.2.5** |
| Spring Web / Data JPA / Validation / Security | Boot-managed |
| JWT | `io.jsonwebtoken` jjwt 0.12.5 (`api`, `impl`, `jackson`) |
| MySQL driver | `com.mysql:mysql-connector-j` (Boot-managed) |
| Build | Maven 3.9.16 locally; `spring-boot-maven-plugin` |
| Server port | 8000 |
| Persistence | Hibernate/JPA, `ddl-auto=update` |
| JSON naming | `SNAKE_CASE` globally |
| Tests | Starter test dependency present, **no test sources** |

### 4.3 Database

| Item | Value |
|---|---|
| Engine | MySQL 8.x (documented) |
| Schema script DB | `hostel_db` |
| Documented DB | `hostel_db` |
| Current local config DB | `hostelManagement` (uncommitted) |
| Port | 3306 |
| Charset | `utf8mb4` / `utf8mb4_unicode_ci` |
| Schema management | Both manual SQL scripts **and** `ddl-auto=update` |

---

## 5. Frontend Inspection

### 5.1 Entry point and routing

`src/main.jsx` mounts:

```
React.StrictMode → BrowserRouter → AuthProvider → App
```

Routes in `src/App.jsx`:

| Path | Component | Protection |
|---|---|---|
| `/` | `HomePage` | Public marketing/landing page |
| `/login` | `LoginPage` | Public |
| `/signup` | `SignupPage` | Public |
| `/students` | `StudentsPage` | Protected + dashboard layout |
| `/rooms` | `RoomsPage` | Protected + dashboard layout |
| `/mess` | `MessPage` | Protected + dashboard layout |
| `/fees` | `FeesPage` | Protected + dashboard layout |
| `/reports` | `ReportsPage` | Protected + dashboard layout |
| any other | — | **No 404 route** (blank render) |

`/login` and `/signup` are not "auth-only" routes; an already-authenticated user can still open them. There is no default redirect from `/` for logged-in users.

### 5.2 Layout and navigation

`DashboardLayout.jsx`:

- Fixed 240px dark sidebar (`#16213e`) with title "Hostel Management".
- Displays "Receptionist: {full_name || username}".
- `NavLink` entries: Students, Rooms, Mess, Fees, Reports.
- "Log out" button clears auth and navigates to `/login`.
- Main content renders `<Outlet />`.
- No mobile drawer/hamburger. `index.css` has **no media queries**, so the dashboard is not responsive below desktop widths.

`HomePage.jsx`:

- Animated public landing page.
- Fixed blurred gradient shapes, gradient hero, two hero images.
- 4-image gallery: Rooms, Campus, Students, Mess (with graceful fallback tile if image fails).
- 4 feature cards: Student Records, Room Allocation, Mess Billing, Fee & Payments.
- CTAs: "Receptionist Login", "Sign up", gallery anchor, "Login to Dashboard →".
- Footer currently reads **"React + FastAPI + MySQL"** (stale; actual stack is Spring Boot).
- Responsive breakpoints at 1024px and 600px.

`LoginPage.jsx` / `SignupPage.jsx`:

- Centered card on a dark gradient page, "Receptionist Portal"/"Receptionist Registration" badge.
- Client-side HTML validation: required fields, email type, username `minLength=3`, password `minLength=6`.
- Submit disables button and shows inline error.
- Login redirects to `location.state.from` or `/students`.
- Signup redirects to `/students` on success.
- Auth pages are responsive by nature (fluid card with `max-width: 420px`).

### 5.3 Authentication/authorization implementation

`AuthContext.jsx`:

- Storage key: **`hostel_auth`** in `localStorage`.
- Stored shape: `{ token, receptionist }`.
- On mount, if a token exists, calls `GET /api/auth/me`; success refreshes the profile, any failure clears storage and logs out.
- `login(username, password)` → `POST /auth/login`, stores token/profile, returns data.
- `signup(payload)` → `POST /auth/signup`, auto-logs in.
- `logout()` clears state and storage.
- Exposes `token`, `receptionist`, `isAuthenticated`, `loading`, `login`, `signup`, `logout`.

`ProtectedRoute.jsx`:

- While `loading`, renders "Checking session...".
- If unauthenticated, `<Navigate to="/login" state={{ from }} replace />`.

`api/client.js`:

- Base URL: `import.meta.env.VITE_API_URL || '/api'`.
- Request interceptor attaches `Authorization: Bearer <token>` from `hostel_auth`.
- Response interceptor on `401` (excluding login/signup) clears `hostel_auth` and hard-redirects to `/login` unless already on a public route.
- All endpoint wrappers are centralized in this file.

There is **only one role**: receptionist. The JWT filter grants `ROLE_RECEPTIONIST`, but no endpoint or UI uses role checks. There is no admin, manager, warden, student, or parent role, and no student self-service login.

### 5.4 API service layer

`frontend/src/api/client.js` exports:

| Function | HTTP call |
|---|---|
| `login` | `POST /auth/login` |
| `signup` | `POST /auth/signup` |
| `getMe` | `GET /auth/me` |
| `getStudents` | `GET /students` |
| `createStudent` | `POST /students` |
| `updateStudent` | `PUT /students/{id}` |
| `deleteStudent` | `DELETE /students/{id}` |
| `getRooms` | `GET /rooms` |
| `getAvailableRooms` | `GET /rooms/available` |
| `createRoom` | `POST /rooms` |
| `assignRoom` | `POST /rooms/assign` |
| `getAllocations` | `GET /rooms/allocations` |
| `getMealPlans` | `GET /mess/plans` — **exported but unused by any page** |
| `recordAttendance` | `POST /mess/attendance` |
| `getAttendance` | `GET /mess/attendance?student_id=…` |
| `getMessBill` | `GET /mess/bill/{studentId}/{monthYear}` |
| `generateMessFee` | `POST /mess/bill/{studentId}/{monthYear}/generate` |
| `getFees` | `GET /fees?student_id=…` |
| `getPayableFees` | `GET /fees/payable` |
| `createFee` | `POST /fees` |
| `recordPayment` | `POST /fees/payments` |
| `getPayments` | `GET /fees/payments` |
| `getStudentReport` | `GET /reports/students` |
| `getOccupancyReport` | `GET /reports/occupancy` |
| `getPaymentReport` | `GET /reports/payments` |

Query-parameter note: `getFees` and `getAttendance` send `student_id`, while the backend `@RequestParam` is `studentId`. Both parameters are declared optional, so the filter is silently ignored rather than erroring. Current UI calls them without arguments, so this is latent.

Unused backend capabilities from the UI: `GET /students/{id}`, `GET /fees/receipts/{paymentId}`, `GET /mess/plans`.

### 5.5 Page-by-page functionality

**StudentsPage**

- Add/update student via one form: roll no, full name, email, phone, course.
- Table columns: Roll No, Name, Course, Phone, Actions.
- Edit populates the form; Cancel resets.
- Delete uses `window.confirm` then API delete.
- Errors shown for load/save; delete has no error handling.
- No search, filter, sort controls, pagination, or detail view.

**RoomsPage**

- Add room: room no, block, capacity (default 2). Status is initialized to `available` in state but no status input is rendered.
- Assign room: selects student, an available room, and a from-date. Sends numeric IDs.
- Tables: all rooms (room, block, capacity, status), and allocations (student ID, room no, from date).
- No room edit/delete, no checkout/unassign, no allocation end date, no maintenance toggle, no capacity enforcement.
- The page-level `load()` has no `try/catch`; a backend failure becomes an unhandled rejection with no inline error.
- Available-room count comes from `/rooms/available` length.

**MessPage**

- Record attendance: student, date, meal (breakfast/lunch/dinner), `present: true` always sent from the form (no UI toggle despite the backend supporting `present`).
- Monthly bill: student + month (`YYYY-MM`), calls calculate; shows meals attended, per-meal rate, total.
- "Generate Fee Record" creates/updates a mess fee; shows an `alert` on success.
- Recent attendance table shows up to 20 records, resolving student names client-side from the loaded student list.
- Meal plans endpoint is never called; plan selection is absent.
- Bill hint text says "Bill = meals attended × per-meal rate".
- No attendance edit/delete; no validation of future dates in UI.
- Page-level `load()` also lacks error handling for its `Promise.all`.

**FeesPage**

- Create fee: student, type (hostel/mess/other), amount (min 0), due date, optional month (`YYYY-MM`).
- Record payment: select from payable fees, amount pre-filled with `balance_due`, payment date default today, mode (cash/upi/card/bank).
- Fee table: ID, student, type, amount, paid, balance, status.
- Payments table: receipt, fee ID, amount, date, mode.
- Uses Indian rupee formatting inside tables but no shared money formatter.
- No fee edit/delete, no receipt detail view, no filtering, no pagination.

**ReportsPage**

- Loads all three reports in parallel.
- Student report: total count + table (roll, name, course).
- Occupancy stats: total rooms, occupied, available, allocations.
- Payment/billing stats: pending amount, paid/collected amount, total billed; recent payments table (top 10 from backend).
- Uses `en-IN` locale formatting for money here.
- No date range, export, print, or charts.

### 5.6 Styling, theme, and UI preservation

- Global CSS in `src/index.css`:
  - Segoe UI/system font, dark navy palette (`#0f3460`, `#16213e`, `#1a1a2e`), light background `#f4f6fb`.
  - Sidebar layout, white rounded cards with subtle shadow, compact form grid (`auto-fit minmax(180px, 1fr)`), simple tables, status-colored stat boxes (pending amber, paid green).
- `Auth.css`: dark gradient auth page, white rounded card, blue gradient button, pill badge, inline error panel.
- `HomePage.css`: animated dark gradient landing page, floating blurred shapes, glassy feature cards, image gallery with hover overlays, entrance animations, responsive breakpoints.
- Images are local static assets under `public/images/gallery/`; no external image dependency.
- No CSS framework, no CSS modules, no styled-components. Class names are global.
- Must preserve: landing page layout/animations/images, auth card layout, sidebar shell, color palette, card/table/form styling, responsive landing/auth behavior.
- Known visual gap to consider (not necessarily "preserve"): dashboard has no responsive/mobile layout.

---

## 6. Backend Inspection

### 6.1 Application and configuration

- `HostelManagementApplication` excludes Spring's default `UserDetailsServiceAutoConfiguration`; auth is custom JWT.
- `application.properties`:
  - `server.port=8000`
  - MySQL URL/user/password (currently hardcoded local override)
  - `spring.jpa.hibernate.ddl-auto=update`
  - `spring.jpa.open-in-view=false`
  - `spring.jackson.property-naming-strategy=SNAKE_CASE`
  - `app.jwt.secret` hardcoded (`hostel-management-jwt-secret-key-min-32-characters-long-for-hs256`)
  - `app.jwt.expiration-ms=86400000` (24 hours)
- `.env.example` documents `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, but the committed properties only interpolate env vars in the pre-modification version. The current modified properties no longer read env vars.

### 6.2 Security configuration

`SecurityConfig`:

- CSRF disabled; CORS enabled for the Vite origins.
- Stateless sessions.
- Permitted: `OPTIONS /**`, `/`, `/health`, `/api/auth/signup`, `/api/auth/login`.
- Authenticated: all other `/api/**` (including `/api/auth/me`).
- Any other request permitted (there are none).
- `BCryptPasswordEncoder` bean.
- `JwtAuthFilter` runs before `UsernamePasswordAuthenticationFilter`.

`JwtAuthFilter`:

- Reads `Authorization: Bearer <token>`.
- Validates signature/expiry via `JwtService`.
- Sets `UsernamePasswordAuthenticationToken` principal = receptionist ID, authority `ROLE_RECEPTIONIST`, details = username.
- Invalid/missing token simply proceeds unauthenticated; Spring then returns 401/403 for protected routes.

`JwtService`:

- HS256 via jjwt, subject = receptionist ID, `username` claim, issue/expiry dates.
- `isValid` parses claims and checks expiry.

### 6.3 REST endpoint inventory

Base path: `http://localhost:8000`

| Method | Path | Auth | Purpose | Frontend use |
|---|---|---|---|---|
| GET | `/` | No | API info message | No |
| GET | `/health` | No | `{status:"ok"}` | No |
| POST | `/api/auth/signup` | No | Create receptionist + token | Yes |
| POST | `/api/auth/login` | No | Authenticate + token | Yes |
| GET | `/api/auth/me` | Yes | Current receptionist profile | Yes |
| GET | `/api/students` | Yes | List students sorted by ID | Yes |
| GET | `/api/students/{id}` | Yes | Get one student | No |
| POST | `/api/students` | Yes | Create student | Yes |
| PUT | `/api/students/{id}` | Yes | Partial update student | Yes |
| DELETE | `/api/students/{id}` | Yes | Delete student | Yes |
| GET | `/api/rooms` | Yes | List rooms sorted by room no | Yes |
| GET | `/api/rooms/available` | Yes | Rooms with status `available` | Yes |
| POST | `/api/rooms` | Yes | Create room | Yes |
| POST | `/api/rooms/assign` | Yes | Allocate available room | Yes |
| GET | `/api/rooms/allocations` | Yes | List allocations + room no | Yes |
| GET | `/api/mess/plans` | Yes | List meal plans | **No** |
| POST | `/api/mess/attendance` | Yes | Record one meal attendance | Yes |
| GET | `/api/mess/attendance` | Yes | List attendance, optional student filter | Yes |
| GET | `/api/mess/bill/{studentId}/{monthYear}` | Yes | Calculate monthly mess bill | Yes |
| POST | `/api/mess/bill/{studentId}/{monthYear}/generate` | Yes | Create/update mess fee record | Yes |
| GET | `/api/fees` | Yes | List fee DTOs, optional student filter | Yes |
| GET | `/api/fees/payable` | Yes | Unpaid/partial fees with balance | Yes |
| POST | `/api/fees` | Yes | Create fee record | Yes |
| POST | `/api/fees/payments` | Yes | Record payment | Yes |
| GET | `/api/fees/payments` | Yes | List payments newest first | Yes |
| GET | `/api/fees/receipts/{paymentId}` | Yes | Get one payment/receipt | **No** |
| GET | `/api/reports/students` | Yes | Student totals + list | Yes |
| GET | `/api/reports/occupancy` | Yes | Room/occupancy counts | Yes |
| GET | `/api/reports/payments` | Yes | Billing/payment summary + recent | Yes |

There are **no** endpoints for room update/delete/checkout, allocation checkout, meal-plan CRUD/assignment, fee update/delete, student search/pagination, user management, roles, complaints, visitors, staff, attendance (non-mess), or dashboard metrics beyond the reports above.

### 6.4 Controllers and service logic

- **AuthController** delegates to `AuthService` (`signup`, `login`, `getProfile`).
- **StudentController** talks directly to `StudentRepository` (no service layer).
- **RoomController** talks directly to repositories; assignment mutates room status.
- **FeeController** delegates to `FeeService`.
- **MessController** delegates billing to `MessBillingService`; attendance/plans directly to repositories.
- **ReportController** aggregates repositories in-memory and via `FeeHelperService`.
- **RootController** serves `/` and `/health`.

### 6.5 DTOs

- `AuthDtos`: `SignupRequest`, `LoginRequest`, `ReceptionistProfile`, `AuthResponse` (token + `token_type` + receptionist).
- `FeeDtos`: `FeeCreateRequest`, `FeeResponse` (includes student name, paid, balance), `PayableFeeResponse`, `PaymentCreateRequest`, `PaymentResponse`.
- `MessAttendanceRequest`: snake_case aliases for student, date, meal.
- `MessBillResponse`: student, month, meals attended, per-meal rate, total.

Bean validation is applied only to signup/login and mess attendance (`@Valid`). Student, room, fee, and payment request bodies have **no** bean validation.

### 6.6 Exception handling

`GlobalExceptionHandler` returns `{ "detail": "..." }`:

| Exception | Status | Message behavior |
|---|---|---|
| `ResourceNotFoundException` | 404 | Entity-specific |
| `BadRequestException` | 400 | Business message |
| `MethodArgumentNotValidException` | 400 | Joined `field: message` list |
| `HttpMessageNotReadableException` | 400 | Generic invalid-data message |
| `DataIntegrityViolationException` | 400 | Heuristics for username/email/receptionist table, else "Could not save data" |
| `DataAccessException` | 500 | MySQL/table hint |
| `Exception` | 500 | Raw exception message |

The frontend error helper reads `detail` first, then `message`, and has a network-error fallback that tells the user to start Spring Boot on port 8000. That text must disappear in local-storage mode.

---

## 7. Database Overview

### 7.1 Schema (`database/schema.sql`)

Database: `hostel_db` (utf8mb4).

**students**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| roll_no | VARCHAR(20) | NOT NULL, UNIQUE |
| full_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(100) | nullable, no unique |
| phone | VARCHAR(15) | nullable |
| course | VARCHAR(50) | nullable |
| created_at | TIMESTAMP | default current |

**rooms**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| room_no | VARCHAR(10) | NOT NULL, UNIQUE |
| block | VARCHAR(20) | nullable |
| capacity | INT | default 2 |
| status | ENUM('available','occupied','maintenance') | default `available` |

**room_allocations**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| student_id | INT | NOT NULL, FK → students.id ON DELETE CASCADE |
| room_id | INT | NOT NULL, FK → rooms.id ON DELETE CASCADE |
| from_date | DATE | NOT NULL |
| to_date | DATE | nullable |

**meal_plans**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| plan_name | VARCHAR(50) | NOT NULL |
| monthly_rate | DECIMAL(10,2) | NOT NULL |
| per_meal_rate | DECIMAL(10,2) | nullable |

**mess_attendance**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| student_id | INT | NOT NULL, FK → students.id CASCADE |
| attendance_date | DATE | NOT NULL |
| meal_type | ENUM('breakfast','lunch','dinner') | NOT NULL |
| present | BOOLEAN | default TRUE |
| — | — | UNIQUE `(student_id, attendance_date, meal_type)` |

**fee_records**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| student_id | INT | NOT NULL, FK → students.id CASCADE |
| fee_type | ENUM('hostel','mess','other') | NOT NULL |
| amount | DECIMAL(10,2) | NOT NULL |
| due_date | DATE | nullable |
| status | ENUM('pending','paid','partial') | default `pending` |
| month_year | VARCHAR(7) | nullable |

**payments**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| fee_record_id | INT | NOT NULL, FK → fee_records.id CASCADE |
| amount_paid | DECIMAL(10,2) | NOT NULL |
| payment_date | DATE | NOT NULL |
| mode | VARCHAR(30) | nullable |
| receipt_no | VARCHAR(30) | UNIQUE |

**receptionists**

| Column | Type | Constraints |
|---|---|---|
| id | INT | PK, auto-increment |
| full_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(100) | NOT NULL, UNIQUE |
| username | VARCHAR(50) | NOT NULL, UNIQUE |
| password_hash | VARCHAR(255) | NOT NULL |
| phone | VARCHAR(15) | nullable |
| active | BOOLEAN | default TRUE |
| created_at | TIMESTAMP | default current |

### 7.2 Schema notes and gaps

- `database/schema.sql` **does not create `receptionists`**; it is created separately by `database/receptionists.sql` (identical table). Both scripts use `CREATE TABLE IF NOT EXISTS`.
- JPA `ddl-auto=update` can create/alter tables at startup, so the runtime schema may diverge from the SQL scripts. There is no migration tool (Flyway/Liquibase).
- No DB unique constraint on `(student_id, fee_type, month_year)` despite the app-level lookup that assumes one mess fee per student/month.
- No seat-level uniqueness or one-active-allocation constraint in `room_allocations`.
- No index definitions beyond primary/unique/FK-implied indexes.
- No `updated_at` columns anywhere.
- `email` has no uniqueness constraint for students (unlike receptionists).
- `payments` has no status/void/reversal concept.
- Dates are `DATE` (no time), except `created_at` timestamps.
- The backend uses snake_case JSON, so entity field names (`rollNo`, `fromDate`, `feeRecordId`, etc.) serialize as `roll_no`, `from_date`, `fee_record_id`.

### 7.3 Seed data (`database/seed.sql`)

- 2 meal plans: Standard (monthly 4500, per meal 50), Premium (monthly 6000, per meal 65).
- 3 rooms: A-101/Block A/capacity 2, A-102/Block A/capacity 2, B-201/Block B/capacity 3; all `available`.
- 2 students: CS2024001 Rahul Sharma (B.Tech CSE), CS2024002 Priya Patel (B.Tech ECE).
- **No allocations, attendance, fees, payments, or receptionist account** are seeded.
- Therefore a fresh install has **no login credentials**; the user must sign up first. This is a critical onboarding detail for both the current app and the Local Storage replacement.

### 7.4 Data relationships

```
receptionists (standalone auth principal)

students 1 ─── * room_allocations * ─── 1 rooms
students 1 ─── * mess_attendance
students 1 ─── * fee_records 1 ─── * payments
meal_plans (standalone rate catalog; no link to students)
```

- All student-owned rows cascade-delete at the database level when a student is deleted.
- Payments cascade-delete when their fee record is deleted.
- Room allocations cascade-delete when either student or room is deleted.
- No ORM relationship mappings (`@ManyToOne`/`@OneToMany`) exist; entities store raw foreign-key integers. Aggregation is done manually in controllers/services.
- Room allocation does **not** reserve a specific bed/seat; `capacity` is informational only.

---

## 8. Business Rules

Only rules actually implemented in code/schema are listed. Where behavior is implicit or buggy, that is noted in §12.

### 8.1 Student registration and management

- Required: `roll_no`, `full_name` (DB NOT NULL); UI also requires both.
- `roll_no` must be unique on **create** (explicit repository check) and at DB level.
- `email`, `phone`, `course` optional.
- Create returns 201.
- Update is partial: only non-null incoming fields overwrite; `roll_no` uniqueness is **not** re-checked in code (DB catches duplicates).
- Delete removes the student and, via DB cascade, allocations, attendance, fees, and payments.
- List sorted ascending by ID.
- No email/phone format validation on students.
- No duplicate email check.

### 8.2 Hostel and room management

- `room_no` required and unique (DB); UI requires it.
- `capacity` defaults to 2 when omitted; UI defaults to 2.
- `status` defaults to `available`; allowed values `available`, `occupied`, `maintenance`.
- Creating a room ignores user-supplied status in the UI (form has no status control) and sends `available`.
- No room update, delete, or maintenance workflow.
- `maintenance` exists in the enum/schema but is not reachable from the UI or any endpoint.

### 8.3 Room allocation and availability

- Allocation requires an existing room whose status is exactly `available`; otherwise 400 "Room is not available".
- On successful allocation, room status is set to `occupied` and the allocation row is saved.
- Only room existence is checked; **student existence is not explicitly checked**. A bad student ID relies on the FK, producing a generic "Could not save data".
- No check for duplicate allocation of the same student.
- No check against `capacity`; a room with capacity 3 becomes `occupied` after the first assignment.
- No checkout/unassign endpoint; `to_date` is accepted by the entity but never set by the UI or backend assignment flow.
- Room status is never returned to `available` manually or automatically.
- "Available rooms" = rooms with `status = available` (not computed from remaining capacity).
- Allocation list includes room number; no student name or student join in the backend response.

### 8.4 Mess management and billing

- Meal types are exactly `breakfast`, `lunch`, `dinner`.
- Attendance requires student ID, date, and meal type; `present` defaults true.
- DB enforces one attendance row per `(student, date, meal_type)`; re-entry is rejected at the DB level (generic error).
- No future-date restriction, no attendance editing, no attendance deletion.
- Attendance list is sorted date descending; optional student filter (backend param mismatch noted).
- Meal plans exist as a catalog (name, monthly rate, per-meal rate) but are **not assigned** to students and are not displayed by the UI.
- Bill formula: **count of `present = true` attendance rows in the calendar month × per-meal rate**.
- Per-meal rate = the `per_meal_rate` of the **first meal plan returned by an unordered `findAll()`**, falling back to ₹50 if none/null. It is not selectable.
- `monthly_rate` is unused in calculations.
- Invalid month format → 400 "Invalid month format. Use YYYY-MM (e.g. 2026-05)".
- Generating a mess fee:
  - Calculates the bill, then finds an existing fee for `(student, feeType=mess, monthYear)`.
  - If found, updates its `amount` (does **not** reset status or clear prior payments).
  - If absent, creates a `pending` mess fee with that amount and month.
  - No due date is set.
  - Returns `fee_record_id`, `amount`, `status`.

### 8.5 Fee management and payments

- Fee types: `hostel`, `mess`, `other`.
- Statuses: `pending`, `paid`, `partial`.
- Creating a fee requires an existing student (explicit check), a fee type, and an amount (DB NOT NULL); no explicit amount > 0 rule.
- New fees are always `pending`.
- `month_year` is optional and free-text (UI suggests `YYYY-MM` only for mess fees).
- Payable fees = fees with status `pending` or `partial` **and** a positive computed balance.
- Balance due = `fee.amount − SUM(payments.amount_paid for fee)`, floored at 0.
- Payment rules:
  - Fee record must exist.
  - Reject when balance ≤ 0: "This fee is already fully paid".
  - Reject when `amount_paid > balance`: "Payment exceeds balance due (₹…)".
  - Mode defaults to `cash`.
  - Receipt number: caller-supplied, else `RCP-` + 8 uppercase hex characters from a random UUID.
  - After saving, status is recomputed: paid total ≥ amount → `paid`; > 0 → `partial`; else `pending`.
- Payments are listed newest first.
- Receipt lookup exists by payment ID but is unused by the UI.
- No payment deletion/refund, no partial-payment history per fee in the UI, no PDF/print receipt.

### 8.6 Reports

- **Student report:** total student count + `[id, roll_no, full_name, course]` for every student.
- **Occupancy report:**
  - `total_rooms` = all rooms.
  - `occupied_rooms` = rooms with status `occupied`.
  - `available_rooms` = rooms with status `available`.
  - `active_allocations` = **total allocation rows** (does not filter by `to_date`; effectively "all allocations").
- **Payment report:**
  - Iterates all fee records and computes `total_billed`, pending/partial counts, paid count, pending amount (sum of remaining balances for pending/partial), paid-fees amount, `paid_amount` = total collected across all payments, `total_collected` = same total, and recent 10 payments.
  - `paid_fees_amount` is returned but not displayed by the UI.
  - Pending amount excludes already-paid portions of partial fees.
- No report filtering by date, room, course, or student.

### 8.7 Roles and permissions

- Only receptionists can authenticate.
- Signup is open to anyone; there is no invite/admin approval.
- All authenticated receptionists have identical access to all data and actions.
- No ownership/tenant scoping: any receptionist can edit/delete any student, room, fee, or payment.
- No audit trail (who created/changed what), despite auth identity being available.

### 8.8 Modules explicitly **not** present

The following were checked for and are **absent** from this project:

- Admin / manager / warden / student / parent roles or portals
- Student login or self-service
- Complaints or grievance management
- Visitor management
- Staff/employee management
- Non-mess attendance
- Hostel/building master beyond `block` text on rooms
- Bed/seat-level allocation
- Dashboard with charts or KPIs (only the Reports page stats)
- Notifications, emails, SMS
- File uploads/documents
- Search, filtering UI, pagination, sorting controls
- Audit logs
- Settings screens
- Export/print (PDF/CSV)
- API documentation (Swagger/OpenAPI)
- Automated tests

---

## 9. Authentication Details (must be preserved behaviorally)

| Aspect | Current implementation |
|---|---|
| Principal type | Receptionist |
| Signup fields | full name, email, username, password, optional phone |
| Signup validation | name/email/username non-blank; valid email; username 3–50; password 6–100; unique username/email |
| Password storage | BCrypt hash, never returned |
| Login | username + password; inactive account rejected |
| Token | JWT HS256, subject = receptionist ID, `username` claim, 24h expiry |
| Token transport | `Authorization: Bearer …` |
| Server session | None (stateless) |
| Client persistence | `localStorage["hostel_auth"] = { token, receptionist }` |
| Session revalidation | `GET /api/auth/me` on app mount |
| Failure behavior | Clear local auth; protected routes redirect to `/login` |
| Logout | Clear context + localStorage; navigate `/login` |
| Authorization | Any authenticated receptionist; no per-role rules |
| CORS | Only Vite dev origins |
| Secret management | Hardcoded JWT secret in `application.properties` |

For Local Storage migration, the observable behavior to preserve is: signup → auto-login → protected dashboard; login → dashboard; refresh → still logged in; logout → public landing/login; invalid/expired session → login redirect; duplicate username/email and wrong-password errors remain user-friendly. The JWT itself does not need to exist locally if equivalent session persistence and validation are implemented, but the `hostel_auth` key and stored receptionist shape should be preserved or deliberately migrated to avoid breaking existing browser sessions.

---

## 10. UI Preservation Requirements

The following should remain visually and behaviorally equivalent after migration:

1. **Landing page (`/`)**
   - Dark navy gradient background, floating blurred colored shapes, animated hero text.
   - Hero heading with gradient span, badge, subtitle, two CTAs, three stats.
   - Two hero images with floating card effect.
   - 4-image gallery with hover overlay and graceful fallback.
   - 4 feature cards with hover lift.
   - Responsive behavior at 1024px and 600px.
   - Local image assets in `public/images/gallery/`.
   - Fix stale footer copy ("FastAPI") during migration, not as part of preservation.

2. **Auth pages (`/login`, `/signup`)**
   - Centered white card on dark gradient, badge, subtitle, error panel, blue gradient submit button.
   - Required/validation behavior and inline errors.
   - Redirect-to-intended-page behavior for protected routes.

3. **Dashboard shell**
   - Fixed dark sidebar, title, receptionist identity, five nav links with active highlight, logout button.
   - Light content area with page header and white cards.
   - Preserve desktop layout; consider adding responsive behavior only with explicit approval.

4. **Module pages**
   - Existing form fields, defaults, and action layout.
   - Existing table columns and ordering.
   - Existing status colors for stat boxes and error text.
   - Currency display in INR (`₹`), including `en-IN` grouping in Reports.
   - Confirmation dialog for student delete; `alert` for mess fee generation (or a clearly approved replacement).

5. **Routing**
   - Same paths and protected-route behavior.
   - No route should break bookmarks to `/students`, `/rooms`, `/mess`, `/fees`, `/reports`.

6. **Static build**
   - Must continue to build with `npm run build` and run under Vite.
   - BrowserRouter requires SPA history fallback in any static host.

---

## 11. Existing Bugs, Incomplete Features, and Inconsistencies

### 11.1 Configuration and documentation

1. **Database name mismatch (high):** committed properties/docs/scripts use `hostel_db`; the uncommitted local properties use `hostelManagement`. With `ddl-auto=update`, the app may create empty tables in a different database than the seeded one.
2. **Uncommitted hardcoded credentials:** the local config removes `DB_*` env interpolation and hardcodes `root/root`. Must not be committed as-is.
3. **Stale docs:** `SETUP_AND_RUN.md` references `CorsConfig.java`, which does not exist (actual: `SecurityConfig.java`); it says "Enter Dashboard", but the button is "Receptionist Login"; README mentions a legacy Python backend not present; HomePage footer says "React + FastAPI + MySQL".
4. **Committed IDE state:** 217 `.metadata` files (~11.7 MB) pollute the repo and may contain local machine paths/settings.
5. **No default credentials:** seed data creates no receptionist, so the first run requires signup and might look broken to a new user.

### 11.2 Functional bugs

6. **Negative payments accepted (high):** `amountPaid` is only checked for `> balance`; a negative value is saved, corrupting paid totals, balances, and reports.
7. **Null payment amount (high):** no `@NotNull`/null check on `PaymentCreateRequest.amountPaid`; a missing amount can cause a 500 (NPE) instead of a validation error.
8. **Mess fee regeneration can corrupt paid fees (high):** generating a bill for an existing fee overwrites `amount` without recalculating status or reconciling payments. An already-`paid` fee can become over/under-paid while still marked paid.
9. **Room capacity is never enforced (medium):** one allocation marks the whole room occupied; capacity is display-only; no multi-student rooms.
10. **No room checkout (medium):** room status never returns to `available`; `to_date` is unused; occupancy accumulates.
11. **Occupancy `active_allocations` is misleading (medium):** it counts all allocation rows regardless of `to_date`, so it is not "active".
12. **Student filter params are ignored (medium/low):** frontend sends `student_id`; backend expects `studentId`. Affects `getFees(studentId)` and `getAttendance(studentId)`.
13. **Student update duplicate roll number (medium):** uniqueness only checked on create; update relies on a generic DB error.
14. **Room create duplicate room number (medium):** no explicit check; generic "Could not save data".
15. **Attendance duplicate handling (medium):** DB unique constraint produces a generic save error, not a helpful "already recorded" message.
16. **Assignment does not verify student exists (medium):** relies on FK; returns generic integrity error.
17. **No duplicate-allocation prevention (medium):** same student can be assigned to multiple available rooms.
18. **Negative/zero fee amounts allowed (low/medium):** no backend validation; UI sets `min="0"`.
19. **Receipt collision risk (low):** random 8-hex receipt suffix has a small collision chance; uniqueness is DB-enforced with a generic error.
20. **Per-meal rate selection is nondeterministic (medium):** first row of an unordered `findAll()`; no plan assignment.
21. **Room status maintenance unreachable (low):** no API/UI path.
22. **Meal plans UI missing (low):** endpoint exists, unused.
23. **Receipt endpoint unused (low):** no receipt detail/print UI.
24. **No 404 route (low):** unknown client paths render an empty app shell.
25. **Missing error handling on Rooms/Mess load and student delete (low):** unhandled promise rejections; no inline error.
26. **Attendance `present` toggle missing (low):** backend supports false, UI always sends true.
27. **No auth expiry handling client-side (low):** relies on server 401/`/auth/me`; a stale token remains in localStorage until a request fails.
28. **Dashboard not responsive (low):** no media queries in `index.css`.
29. **JSON error shape drift (low):** frontend helper supports FastAPI-style `detail` arrays, but Spring returns a string; dead code at best.

### 11.3 Incomplete features

- Room lifecycle: no edit, delete, maintenance, checkout, transfer.
- Fee lifecycle: no edit, delete, waive, refund, receipt view.
- Attendance lifecycle: no edit, delete, bulk entry, or present/absent toggle.
- No student detail/history view (allocations, fees, attendance per student).
- No search/sort/filter/pagination anywhere.
- No export/print.
- No audit or user management.
- No automated tests.

---

## 12. Migration Assessment

### 12.1 Features that can move to Local Storage

All current business functionality is client-mappable:

| Domain | Local Storage approach |
|---|---|
| Auth/receptionists | `hostel_users` collection with salted password hashes (Web Crypto PBKDF2/SHA-256), session key separate from password data |
| Students | `hostel_students` collection; integer IDs preserved for references |
| Rooms | `hostel_rooms` collection; status enum preserved |
| Allocations | `hostel_allocations`; denormalized room number optional, IDs authoritative |
| Meal plans | `hostel_meal_plans`; deterministic rate selection |
| Mess attendance | `hostel_mess_attendance`; enforce composite uniqueness |
| Fees | `hostel_fees`; computed `amount_paid`/`balance_due` at read time |
| Payments | `hostel_payments`; generated receipt numbers |
| Reports | Derived selectors from the collections above |

Recommended storage shape: one localStorage key per collection (or one versioned root object) plus a schema version and seed flag. Provide an idempotent seed initializer mirroring `seed.sql`.

### 12.2 Backend dependencies that must eventually be removed

- `axios` and all HTTP endpoint wrappers in `src/api/client.js`.
- `VITE_API_URL` and the Vite `/api` proxy.
- Spring Boot backend directory (`backend-spring/`) and Maven/Java toolchain.
- MySQL, `database/*.sql`, JDBC driver, JPA/Hibernate, `ddl-auto`.
- Spring Security, JWT (`jjwt`), BCrypt server-side hashing, CORS config.
- Network-error messages and backend-port instructions in `apiError.js` and page copy.
- Server-side exception messages; replace with local validation messages.

Do **not** remove these in Phase 1. Removal should happen only after local parity and explicit approval.

### 12.3 Authentication behavior to preserve

- Signup form fields and validation rules (username 3–50, password ≥ 6, email format, unique username/email).
- Auto-login after signup.
- Login by username + password; generic "Invalid username or password".
- Inactive/deactivated account rejection (even though no UI deactivates accounts today).
- Persisted session across refresh.
- Protected-route guard and intended-route redirect.
- Logout clearing session.
- Sidebar receptionist display name.
- `hostel_auth` localStorage key or a deliberate migration of existing sessions.

Because Local Storage is not secure, document clearly that client-side password hashing and auth are demonstrative only and not production security.

### 12.4 Data relationships and validation rules to reimplement

Relationships:

- student → allocations, attendance, fees; fee → payments.
- Deleting a student must cascade to allocations, attendance, fees, and payments.
- Deleting a fee must cascade to its payments (no UI currently deletes fees).
- IDs must remain unique and references must not dangle.

Validation to enforce (and ideally improve):

- Unique student roll number (create **and** update).
- Unique room number.
- Unique receptionist username and email.
- Unique `(student_id, attendance_date, meal_type)`.
- Payment amount must be a positive number ≤ balance.
- Fee amount must be a positive number; fee type must be one of the enum values.
- Month format `YYYY-MM` for mess billing.
- Room must be available before assignment.
- Unknown IDs should produce clear errors.
- Required fields per forms/entities.

### 12.5 Existing sample data to seed or preserve

- 2 students: CS2024001 Rahul Sharma (B.Tech CSE), CS2024002 Priya Patel (B.Tech ECE).
- 3 rooms: A-101/Block A/2, A-102/Block A/2, B-201/Block B/3 — all available.
- 2 meal plans: Standard ₹4500/month ₹50/meal; Premium ₹6000/month ₹65/meal.
- No allocations, attendance, fees, payments, or receptionist account.
- Seed IDs are auto-increment (students 1–2, rooms 1–3, plans 1–2); Local Storage seeding should assign deterministic IDs.

### 12.6 Key risks

| Risk | Severity | Mitigation |
|---|---|---|
| **Silent data loss on migration** — existing Local Storage `hostel_auth` or any new keys overwritten by seed | High | Versioned schema, detect existing data, migrations idempotent, never reseed destructively |
| **Data-model drift** — snake_case DTOs vs camelCase JS vs integer FK IDs | High | Define one canonical JS schema and adapter, preserve IDs, document field mapping |
| **Business-rule drift** — rules currently spread across controllers/services/DB | High | Port rules with parity tests (payments, balances, cascade deletes, occupancy) |
| **Mess billing ambiguity** — which meal plan rate applies | High | Make rate explicit/selectable or deterministically first plan by ID, and document |
| **Auth semantics change** — token expiry, 401 redirects, `/auth/me` refresh | Medium | Reproduce session TTL or intentionally define new behavior; migrate `hostel_auth` |
| **Unsafe plaintext passwords** | Medium | Use Web Crypto PBKDF2 with per-user salt; warn this is not production security |
| **Storage quota (~5 MB)** | Medium | Collections are small; add quota handling and export/import backup |
| **Cascade/delete orphans** | Medium | Central repository delete functions that cascade in one transaction-like update |
| **Concurrent tabs overwrite state** | Medium | `storage` event sync or read-before-write; document single-user assumption |
| **Committed `.metadata` and DB config** | Medium | Exclude from migration work; preserve uncommitted config; clean up only with approval |
| **UI regressions** | Medium | Snapshot key pages visually before changing data layer; keep CSS class names |
| **Vite "migration" misconception** | Low | Vite 6 is already used; do not rebuild the toolchain unnecessarily |
| **Stale docs/copy** | Low | Update README/SETUP/HomePage footer after code parity |
| **No tests** | Medium | Add unit tests for storage, billing, payments, cascades before deleting backend |

### 12.7 Migration dependencies and order constraints

- The storage schema must be designed before page refactors.
- Auth/session must be available before protected pages can be exercised.
- Students and rooms must exist before allocations; students must exist before attendance and fees; fees before payments.
- Seed data must be loadable before Reports can show non-zero values.
- Mess billing depends on attendance and meal plans.
- Backend removal must be last, after every UI path works without HTTP.
- Do not touch the modified `application.properties` or database scripts while migrating.

---

## 13. Recommended Phase Sequence

> Phase 1 (this report) is complete. The following is a proposal only; no migration work has started.

1. **Phase 2 — Target data contract and storage design**
   - Define versioned localStorage schema, key names, ID strategy, date/currency conventions.
   - Document parity mapping from SQL tables/entities to collections.
   - Decide auth/session design and migration of `hostel_auth`.
   - Decide how to handle existing seed and any existing local data.
   - Freeze UI behavior baseline (screenshots/route checklist).

2. **Phase 3 — Storage and domain layer (no UI changes)**
   - Implement storage adapter, repositories/selectors, cascade deletes, seed initializer.
   - Port validation and business rules (students, rooms, allocations, attendance, billing, fees, payments, reports).
   - Add unit tests for calculations, uniqueness, cascades, and edge cases (negative payments, overpayment, duplicate attendance, paid-fee regeneration).

3. **Phase 4 — Authentication migration**
   - Replace Axios auth with local user store + Web Crypto hashing + session persistence.
   - Preserve signup/login/logout/guard/redirect behavior and error messages.
   - Handle legacy `hostel_auth` token sessions gracefully.

4. **Phase 5 — Page-by-page API replacement**
   - Order: Students → Rooms → Mess → Fees → Reports.
   - Replace API imports with domain functions while preserving forms, tables, copy, CSS, and routes.
   - Keep behavior fixes scoped and explicitly approved (e.g., payment validation, occupancy correctness).

5. **Phase 6 — UI polish and gap closure**
   - Fix stale footer/docs copy, remove backend-port error messages, add 404.
   - Decide whether to add missing `present` toggle, meal plan display, receipt view, responsive dashboard.
   - Preserve or improve only with approval.

6. **Phase 7 — Backend decoupling and cleanup**
   - Remove Axios/proxy/env API config.
   - Archive/remove `backend-spring/` and SQL runtime dependency only after parity sign-off.
   - Update README/SETUP for the local-only app; optionally clean committed `.metadata` separately.

7. **Phase 8 — Verification and handoff**
   - Full route/feature regression, refresh persistence, cascade/delete checks, report totals.
   - Browser storage backup/restore instructions.
   - Final acceptance report.

---

## 14. Open Decisions for Phase 2

These require explicit approval and should not be assumed:

1. Should Local Storage auth store a session token, or only a user ID + expiry?
2. Should existing `hostel_auth` sessions be migrated or invalidated on first run?
3. Should seed data be auto-loaded on first run, and should a demo receptionist be provided?
4. Should the app keep the name "Receptionist", or introduce admin/student roles?
5. Which meal plan rate should drive mess billing (first by ID, selected plan, or per-student plan)?
6. Should known bugs be fixed during migration (negative payments, capacity, checkout, paid-fee regeneration, filters) or preserved for strict parity?
7. Should the dashboard get a mobile layout, or preserve the current desktop-only shell?
8. Should `backend-spring/`, `database/`, and the committed `.metadata` be archived or deleted in a later phase?
9. What should happen if localStorage is full, cleared, or corrupted?
10. Is data import from the existing MySQL database required, or is fresh seed data acceptable?

---

## 15. Inspection Limitations

- The app was **not started**; findings are derived from static source, configuration, and git inspection.
- The live MySQL database was **not** queried or modified. Actual row counts and any uncommitted database state are unknown.
- `node_modules` and Maven `target` were not audited file-by-file.
- No browser rendering was performed; visual notes come from JSX/CSS source.
- Package versions marked "installed" come from `package-lock.json`; local runtime versions are noted separately.
- No tests were run because none exist.

---

## 16. Phase 1 Completion Checklist

- [x] Root, frontend, backend, database, and docs structure inspected
- [x] Frontend dependencies, routes, pages, components, auth, API client, and CSS inventoried
- [x] Backend versions, controllers, services, DTOs, entities, repositories, security, validation, and exceptions inventoried
- [x] Database schema, constraints, relationships, and seed data documented
- [x] Business rules per module documented
- [x] Migration assessment and risks documented
- [x] Git branch, HEAD, committed history, staged/modified/untracked state recorded
- [x] Existing uncommitted work identified and preserved
- [x] No source files modified, no dependencies installed/removed, no database changes, no commits/pushes
- [x] Report created at project root

**Awaiting approval before Phase 2.**
