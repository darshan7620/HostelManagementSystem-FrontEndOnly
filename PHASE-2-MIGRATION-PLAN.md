# Phase 2 — Migration Architecture and Implementation Plan

**Project:** Hostel Management System
**Source baseline:** `master` @ `8299258d4b94dd432b43e8a15a6bab0beba39ce6`
**Primary reference:** `PHASE-1-INSPECTION-REPORT.md`
**Plan date:** 2026-12-03
**Status:** Planning only. No application source, backend, database, dependency, or git state has been changed. The only new file is this plan.

---

## 1. Purpose and Scope

This document defines how the existing React + Vite frontend and Spring Boot + MySQL backend will become a **browser-only React + Vite application** that persists all application data in **`localStorage`**.

### 1.1 In scope

- Complete target frontend architecture and layer responsibilities.
- Versioned local-storage schema for all existing entities.
- A one-to-one mapping from every existing controller, service, repository, entity, DTO, and API endpoint to a frontend replacement.
- Local receptionist authentication and session behavior.
- Reimplementation of all existing business rules.
- Explicit, documented fixes for confirmed defects.
- Seed data, backup/restore, import validation, corruption recovery, and schema versioning.
- Phased delivery with approval gates.
- Acceptance criteria for the browser-only release.

### 1.2 Out of scope

- New business modules or new roles.
- Admin, manager, warden, student, or parent portals.
- Complaints, visitors, non-mess attendance, or staff management.
- Multi-user server sync, cloud storage, or multi-device sharing.
- A production-grade security model. Local-storage authentication is demonstrative only.
- Automatic data import from the current MySQL database. No export endpoint or MySQL dump is part of this repository. Fresh seed data is the default; importing existing database rows would require a separate approved task and a defined JSON source.

### 1.3 Constraints carried from Phase 1

- Preserve the existing UI, routes, page workflows, CSS, and visual identity.
- Preserve the existing receptionist-only role model.
- Preserve existing business behavior unless a confirmed bug is explicitly corrected.
- Do not reintroduce backend calls, Axios, MySQL, Spring Boot, JWT, or server-side sessions.
- Keep all data local to the browser origin.
- Version the storage schema and never destroy existing data silently.
- Do not touch the existing uncommitted `backend-spring/src/main/resources/application.properties` change during planning or implementation until backend cleanup is explicitly approved.
- The frontend already uses **Vite 6**. No build-tool migration is required; only the persistence/auth/API layers change.

### 1.4 Architectural principles

1. **Single source of truth in the browser.** React state is transient; the local database is authoritative.
2. **One storage module.** Only the storage infrastructure touches `window.localStorage`.
3. **Repositories own collections; services own workflows.** Pages never read/write storage directly.
4. **Transactions across collections.** Multi-entity operations (allocation, payment, cascading delete, mess-fee generation) execute as one write or not at all.
5. **Preserve API-shaped view models.** Services return objects shaped like the current backend JSON (snake_case), so page markup and table columns change as little as possible. Internal records stay camelCase.
6. **Fail visibly, never silently.** Corruption, quota errors, import errors, and validation failures never overwrite data.
7. **Corrections are explicit.** Every behavior change is listed in §5 with its rationale and its previous behavior.

---

## 2. Target Architecture

### 2.1 Runtime architecture

```
Browser (single origin, e.g. http://localhost:5173)
┌─────────────────────────────────────────────────────────────┐
│ React 18 + Vite 6 SPA                                       │
│                                                             │
│  Pages / Components  ──►  Context (Auth)                    │
│         │                                                   │
│         ▼                                                   │
│  Service Layer  (business rules, validation, transactions)  │
│         │                                                   │
│         ▼                                                   │
│  Repository Layer  (collections, IDs, lookups, cascades)    │
│         │                                                   │
│         ▼                                                   │
│  Storage Infrastructure  (schema, version, atomic writes)   │
│         │                                                   │
│         ▼                                                   │
│  window.localStorage                                        │
│    ├─ hostel_ms_db          (application database)          │
│    ├─ hostel_auth           (session only)                  │
│    ├─ hostel_ms_db_backup_auto                              │
│    └─ hostel_ms_db_corrupt_<timestamp>                      │
└─────────────────────────────────────────────────────────────┘
```

There is no network layer, no REST client, no server process, and no database process.

### 2.2 Proposed source layout

```text
frontend/src/
├── main.jsx
├── App.jsx
├── index.css
├── pages/                         # existing pages, unchanged structure
│   ├── Auth/{LoginPage,SignupPage}.jsx + Auth.css
│   ├── Home/{HomePage}.jsx + HomePage.css
│   ├── Students/StudentsPage.jsx
│   ├── Rooms/RoomsPage.jsx
│   ├── Mess/MessPage.jsx
│   ├── Fees/FeesPage.jsx
│   └── Reports/ReportsPage.jsx
├── components/
│   ├── DashboardLayout.jsx        # existing
│   ├── ProtectedRoute.jsx         # existing
│   ├── StorageRecoveryBanner.jsx  # new, recovery/quota notices
│   └── DataBackupPanel.jsx        # new, export/import/reset controls
├── context/
│   └── AuthContext.jsx            # local session implementation
├── storage/
│   ├── keys.js                    # storage key constants
│   ├── schema.js                  # schema version, defaults, seed, shape validator
│   ├── localStorageAdapter.js     # get/set/remove/probe, quota + error mapping
│   ├── database.js                # read/write/transaction/migrate/subscribe
│   ├── migrations.js              # ordered schema migrations
│   └── backup.js                  # export, import validation, auto backup
├── repositories/
│   ├── baseRepository.js          # generic collection helpers
│   ├── receptionistRepository.js
│   ├── studentRepository.js
│   ├── roomRepository.js
│   ├── allocationRepository.js
│   ├── mealPlanRepository.js
│   ├── attendanceRepository.js
│   ├── feeRepository.js
│   └── paymentRepository.js
├── services/
│   ├── authService.js
│   ├── sessionService.js
│   ├── studentService.js
│   ├── roomService.js
│   ├── allocationService.js
│   ├── messService.js
│   ├── feeService.js
│   ├── reportService.js
│   └── dataService.js             # health, backup, reset
├── domain/
│   ├── constants.js               # enums, limits, storage keys, TTL
│   ├── errors.js                  # AppError + error codes
│   ├── validators.js              # required/enum/date/money/length checks
│   ├── password.js                # Web Crypto PBKDF2
│   ├── money.js                   # round/add/format-safe helpers
│   ├── dates.js                   # local ISO dates, month bounds
│   └── mappers.js                 # record ↔ API-shaped view model
├── hooks/
│   └── useStorageStatus.js        # corruption/quota state
└── utils/
    └── errorMessage.js            # replaces apiError.js
```

After final cleanup, `src/api/client.js`, the Vite `/api` proxy, and the `axios` dependency are removed.

### 2.3 Layer responsibilities

| Layer | Owns | Must not do |
|---|---|---|
| **Pages/components** | Rendering, local form state, calling services, showing errors/loading | Touch `localStorage`, perform business calculations, import repositories |
| **Context** | Current session, login/signup/logout orchestration, auth loading state | Store application data or query repositories directly except through `authService` |
| **Services** | Validation, business rules, cross-collection transactions, derived values, API-shaped view models | Direct `localStorage` access, JSX |
| **Repositories** | Collection reads/writes, ID sequencing, simple lookups, deleting by foreign key, uniqueness helpers | Business decisions such as payment limits or allocation capacity |
| **Storage infrastructure** | Serialization, schema version, atomic write, revision, migrations, quota/corruption handling, storage events | Business validation |
| **Domain utilities** | Pure helpers: constants, errors, dates, money, password hashing, mappers | Side effects other than Web Crypto hashing |
| **Backup** | Export envelope, import parsing/shape validation, auto-backup, restore | UI rendering |

### 2.4 Responsibilities of every proposed module

| Module | Responsibility |
|---|---|
| `storage/keys.js` | Export canonical key names; no literals elsewhere. |
| `storage/schema.js` | `SCHEMA_VERSION`, `SEED_VERSION`, default empty database, seed factory, shape validation, collection names, field constraints. |
| `storage/localStorageAdapter.js` | Probe availability; `getItem`/`setItem`/`removeItem`; convert `QuotaExceededError`/`SecurityError` into `AppError` codes. |
| `storage/database.js` | `readDatabase`, `writeDatabase`, `transaction`, `bootstrap`, `migrateIfNeeded`, `subscribe`, revision checks, corruption quarantine. |
| `storage/migrations.js` | Ordered `{ from, to, migrate(db) }` functions. Version 1 is the initial schema; future changes append. |
| `storage/backup.js` | Build export envelope, validate imported JSON, dry-run summary, create/restore auto backup, reset to seed with confirmation. |
| `repositories/baseRepository.js` | `list`, `findById`, `insert` (assign next ID), `update`, `remove`, `exists`, `nextId`; all operate on a transaction draft. |
| `receptionistRepository` | Find by ID/username/email, case-insensitive uniqueness checks, insert/update. |
| `studentRepository` | List sorted by ID, find by ID/roll number, unique roll check, insert/update/remove. |
| `roomRepository` | List sorted by room number, find by ID/room number, filter by status, unique room check. |
| `allocationRepository` | List, find active by student/room, count active by room, insert/update, remove by student/room. |
| `mealPlanRepository` | List ordered by ID, first plan by ID. |
| `attendanceRepository` | List by date desc, by student, find by composite key, insert, remove by student. |
| `feeRepository` | List newest first, by student, by status set, by student+type+month, insert/update, remove by student. |
| `paymentRepository` | List newest first, by fee, sum by fee ID, sum all, insert, remove by fee IDs. |
| `authService` | Signup/login validation, password hashing/verification, user activation, session creation, current-user retrieval, logout. |
| `sessionService` | Session envelope read/write/expiry, legacy `hostel_auth` detection, session-to-user verification. |
| `studentService` | CRUD + uniqueness + cascade delete across allocations, attendance, fees, payments. |
| `roomService` | List/available/create + room-number uniqueness + status rules. |
| `allocationService` | Assign, list, active-allocation definition, capacity checks, room-status synchronization. |
| `messService` | Meal plan read, attendance record/list with friendly duplicates, month bill calculation, safe mess-fee generation. |
| `feeService` | Fee list/payable/create, payment recording, receipt lookup, paid/balance/status calculations. |
| `reportService` | Student, occupancy, and payment reports with the same response keys as today. |
| `dataService` | Health check, export/import orchestration, reset-to-seed, corruption recovery choices. |
| `domain/errors.js` | `AppError` with `code`, `message`, `status`, `fields`; conversion from unknown errors. |
| `domain/validators.js` | Required strings, max lengths, enums, email, month, ISO date, positive money, integer capacity. |
| `domain/money.js` | `roundMoney`, `sumMoney`, `maxMoney`, `formatMoney` (formatting stays UI-side where it already exists). |
| `domain/dates.js` | `todayLocalISO`, `isValidISODate`, `isValidMonth`, `monthOf`, `isActiveAllocationOn`. |
| `domain/password.js` | PBKDF2-SHA-256 derive/verify, random salt, encoded hash format. |
| `domain/mappers.js` | Internal camelCase record → existing snake_case API-shaped view model. |
| `utils/errorMessage.js` | UI-facing message extraction; replaces network-specific `apiError.js` text. |

### 2.5 Application routing (unchanged)

| Path | Component | Protection |
|---|---|---|
| `/` | `HomePage` | Public |
| `/login` | `LoginPage` | Public |
| `/signup` | `SignupPage` | Public |
| `/students` | `StudentsPage` | `ProtectedRoute` + `DashboardLayout` |
| `/rooms` | `RoomsPage` | Protected |
| `/mess` | `MessPage` | Protected |
| `/fees` | `FeesPage` | Protected |
| `/reports` | `ReportsPage` | Protected |
| `*` | Optional `NotFoundPage` | Public |

Rules:

- No route path changes.
- Sidebar order and labels remain Students, Rooms, Mess, Fees, Reports.
- Login success still navigates to the attempted protected path or `/students`.
- Signup success still navigates to `/students`.
- Logout still navigates to `/login`.
- A 404 route may be added in the integration phase as a low-risk improvement; it does not alter existing routes.

### 2.6 Data flow examples

**Create student**

```
StudentsPage form
  → studentService.createStudent(form)
    → validators (required fields, lengths)
    → database.transaction(draft => {
         studentRepository.findByRollNo (case-insensitive)
         studentRepository.insert
       })
  → returns API-shaped student
  → page updates list
```

**Assign room**

```
RoomsPage form
  → allocationService.assignRoom({ studentId, roomId, fromDate })
    → validators + student exists + room exists + not maintenance
    → database.transaction(draft => {
         activeForStudent = allocationRepository.findActiveByStudent
         activeInRoom = allocationRepository.countActiveByRoom
         assert no duplicate and activeInRoom < room.capacity
         allocationRepository.insert
         room.status = activeInRoom + 1 >= capacity ? 'occupied' : 'available'
       })
  → returns allocation with room_no
```

**Record payment**

```
FeesPage form
  → feeService.recordPayment(payload)
    → database.transaction(draft => {
         fee exists
         balance = computeBalance(fee, payments)
         assert amountPaid finite and > 0 and <= balance
         paymentRepository.insert with unique receipt
         fee.status = recomputeStatus(fee, paidTotal)
       })
  → returns API-shaped payment
```

### 2.7 Validation and error handling architecture

- **Validation location:** services, using shared validators. Repositories enforce collection uniqueness helpers; database shape validation is structural only.
- **Error type:** `AppError` with:
  - `code`: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `AUTH_INVALID`, `AUTH_INACTIVE`, `SESSION_EXPIRED`, `STORAGE_UNAVAILABLE`, `STORAGE_QUOTA`, `STORAGE_CORRUPT`, `IMPORT_INVALID`, `INTERNAL_ERROR`.
  - `message`: user-facing text matching existing wording where possible.
  - `status`: numeric equivalent for parity with old UI checks (400/401/404/409/423/500).
  - `fields`: optional map for field-level messages.
- **UI helper:** `getErrorMessage(err, fallback)` returns `err.message` for `AppError`, otherwise the fallback. It must not mention ports, servers, or Spring Boot.
- **Transaction failure:** a thrown `AppError` prevents the write; the previous database state remains intact.
- **Unexpected error:** wrap as `INTERNAL_ERROR`, log to console in development, show a safe message.

### 2.8 Reporting and calculation services

- Calculations live only in `feeService`, `messService`, `allocationService`, and `reportService`.
- Pages receive ready-to-render values and may only format currency/date for display.
- Money uses a single `roundMoney` helper at every boundary; no floating-point accumulation without rounding.
- Reports are derived on demand from stored records; no report totals are persisted.
- Stored fee `status` is maintained by the fee service and recomputed during import normalization, not trusted blindly.

---

## 3. Local Storage Data Model

### 3.1 Storage keys

| Key | Purpose | Lifetime |
|---|---|---|
| `hostel_ms_db` | Complete application database (all business entities + metadata). | Until user resets/imports; survives restarts. |
| `hostel_auth` | Session envelope only. No business data. | Until logout/expiry; separate from export. |
| `hostel_ms_db_backup_auto` | Last known-good snapshot created before migration/import/reset. | Rotated on next backup. |
| `hostel_ms_db_corrupt_<timestamp>` | Quarantined raw value that failed parsing/shape validation. | Kept for manual recovery; user may delete later. |
| `hostel_ms_notice` | One-time UI notice (e.g., legacy session invalidated). | Cleared after display. |

Rationale for one database key: the dataset is small, writes are naturally atomic per key, cross-entity transactions are simple, and JSON backup/restore is a single document. Session data is deliberately separate so exporting data does not export an active login.

### 3.2 Root database envelope

```js
{
  schemaVersion: 1,
  revision: 0,
  meta: {
    appName: "Hostel Management System",
    createdAt: "2026-12-03T10:00:00.000Z",
    updatedAt: "2026-12-03T10:00:00.000Z",
    seededAt: "2026-12-03T10:00:00.000Z",
    seedVersion: 1,
    lastBackupAt: null,
    lastMigrationAt: null
  },
  sequences: {
    receptionists: 0,
    students: 2,
    rooms: 3,
    roomAllocations: 0,
    mealPlans: 2,
    messAttendance: 0,
    feeRecords: 0,
    payments: 0
  },
  receptionists: [],
  students: [],
  rooms: [],
  roomAllocations: [],
  mealPlans: [],
  messAttendance: [],
  feeRecords: [],
  payments: []
}
```

- `revision` increments on every successful write and is used for optimistic concurrency checks.
- `sequences.<collection>` stores the highest issued integer ID. IDs are never reused, including after deletes.
- `schemaVersion` is the only field used to select a migration path.
- `seedVersion` records which seed content was applied; it prevents accidental reseeding.
- All arrays are always present; migrations and imports normalize missing arrays to `[]` only when the schema explicitly permits it.

### 3.3 Metadata

| Field | Type | Required | Default | Rule |
|---|---|---|---|---|
| `appName` | string | yes | `"Hostel Management System"` | Constant; informational. |
| `createdAt` | ISO timestamp | yes | initialization time | Never changed after creation. |
| `updatedAt` | ISO timestamp | yes | every write | Updated by database writer. |
| `seededAt` | ISO timestamp \| null | yes | initialization time | Set when seed applied. |
| `seedVersion` | integer | yes | `1` | Current seed constant. |
| `lastBackupAt` | ISO timestamp \| null | yes | `null` | Set when auto/user backup created. |
| `lastMigrationAt` | ISO timestamp \| null | yes | `null` | Set after successful migration. |

### 3.4 Entity schemas

All entity IDs are positive integers assigned from the collection sequence. All timestamps are ISO 8601 UTC strings. Dates are `YYYY-MM-DD` strings. Months are `YYYY-MM` strings. Money values are JavaScript numbers rounded to 2 decimals.

#### 3.4.1 `receptionists`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `fullName` | string | yes | Trimmed; 1–100 chars. |
| `email` | string | yes | Trimmed, lowercase; valid email; 1–100; unique case-insensitive. |
| `username` | string | yes | Trimmed; 3–50; unique case-insensitive. |
| `passwordHash` | string | yes | Encoded PBKDF2 value; never returned to UI or stored in session. |
| `phone` | string \| null | no | Trimmed; max 15; empty → `null`. |
| `active` | boolean | yes | Default `true`. Inactive users cannot log in. |
| `createdAt` | ISO timestamp | yes | Set on insert. |
| `updatedAt` | ISO timestamp | yes | Set on insert/update. |

#### 3.4.2 `students`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `rollNo` | string | yes | Trimmed; 1–20; unique case-insensitive. |
| `fullName` | string | yes | Trimmed; 1–100. |
| `email` | string \| null | no | Trimmed; max 100; no uniqueness (parity with DB). |
| `phone` | string \| null | no | Trimmed; max 15. |
| `course` | string \| null | no | Trimmed; max 50. |
| `createdAt` | ISO timestamp | yes | Set on insert. |
| `updatedAt` | ISO timestamp | yes | Set on insert/update. |

`email`, `phone`, and `course` follow current behavior: optional, and empty strings normalize to `null` for cleaner storage (no UI-visible difference).

#### 3.4.3 `rooms`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `roomNo` | string | yes | Trimmed; 1–10; unique case-insensitive. |
| `block` | string \| null | no | Trimmed; max 20. |
| `capacity` | integer | yes | Default `2`; integer ≥ 1. |
| `status` | string enum | yes | `available` \| `occupied` \| `maintenance`; default `available`. |
| `createdAt` | ISO timestamp | yes | Set on insert. |
| `updatedAt` | ISO timestamp | yes | Set on insert/update. |

`capacity ≥ 1` is a corrective validation (see §5, BF-03); the former DB column accepted any integer. `status` is kept synchronized by `allocationService` after assignment.

#### 3.4.4 `roomAllocations`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `studentId` | integer | yes | Must reference an existing student. |
| `roomId` | integer | yes | Must reference an existing room. |
| `fromDate` | date | yes | Valid `YYYY-MM-DD`; defaults to today in UI only. |
| `toDate` | date \| null | no | Valid date ≥ `fromDate` when present; `null` = active. |
| `createdAt` | ISO timestamp | yes | Set on insert. |

Active allocation definition:

```js
isActiveAllocation(allocation, today = todayLocalISO()) {
  return !allocation.toDate || allocation.toDate >= today;
}
```

There is no checkout UI or endpoint today, so allocations remain active. The field is retained to match the existing schema and to support future checkout without a schema change.

#### 3.4.5 `mealPlans`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `planName` | string | yes | Trimmed; 1–50. |
| `monthlyRate` | number | yes | ≥ 0; 2 decimals. |
| `perMealRate` | number \| null | no | ≥ 0; 2 decimals; used by mess billing. |
| `createdAt` | ISO timestamp | yes | Set on insert. |

No meal-plan CRUD page exists today; the collection is read-only in the migrated UI.

#### 3.4.6 `messAttendance`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `studentId` | integer | yes | Must reference an existing student. |
| `attendanceDate` | date | yes | Valid `YYYY-MM-DD`. |
| `mealType` | string enum | yes | `breakfast` \| `lunch` \| `dinner`. |
| `present` | boolean | yes | Default `true`. UI currently always sends `true`. |
| `createdAt` | ISO timestamp | yes | Set on insert. |

Composite uniqueness: **one record per `(studentId, attendanceDate, mealType)`**, case-insensitive on meal type (enum-normalized).

#### 3.4.7 `feeRecords`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `studentId` | integer | yes | Must reference an existing student. |
| `feeType` | string enum | yes | `hostel` \| `mess` \| `other`. |
| `amount` | number | yes | Finite, > 0, 2 decimals (corrective; §5 BF-9). |
| `dueDate` | date \| null | no | Valid `YYYY-MM-DD` when present. |
| `monthYear` | string \| null | no | `YYYY-MM` when present. |
| `status` | string enum | yes | `pending` \| `paid` \| `partial`; default `pending`; derived from payments. |
| `createdAt` | ISO timestamp | yes | Set on insert. |
| `updatedAt` | ISO timestamp | yes | Set on insert/payment/update. |

Derived (never stored): `amountPaid`, `balanceDue`, `studentName`.

#### 3.4.8 `payments`

| Field | Type | Required | Constraints / default |
|---|---|---|---|
| `id` | integer | yes | Primary key; sequence-managed. |
| `feeRecordId` | integer | yes | Must reference an existing fee record. |
| `amountPaid` | number | yes | Finite, > 0, ≤ current balance, 2 decimals. |
| `paymentDate` | date | yes | Valid `YYYY-MM-DD`; defaults to today in UI. |
| `mode` | string | yes | Default `cash`; max 30; UI offers cash/upi/card/bank. |
| `receiptNo` | string | yes | Unique; max 30; auto `RCP-XXXXXXXX` unless supplied. |
| `createdAt` | ISO timestamp | yes | Set on insert. |

Receipt format: `RCP-` + 8 uppercase characters from `crypto.getRandomValues` (not `Math.random`), with a uniqueness retry loop (up to 10 attempts) before failing with `CONFLICT`.

### 3.5 Referential integrity and cascade rules

| Relationship | Enforcement |
|---|---|
| `roomAllocations.studentId → students.id` | Insert rejects unknown student. |
| `roomAllocations.roomId → rooms.id` | Insert rejects unknown room. |
| `messAttendance.studentId → students.id` | Insert rejects unknown student. |
| `feeRecords.studentId → students.id` | Create/import rejects unknown student. |
| `payments.feeRecordId → feeRecords.id` | Insert rejects unknown fee. |
| Delete student | Cascades to allocations, attendance, fees, and payments for that student. |
| Delete fee (not exposed in UI today) | Cascades to its payments. |
| Delete room / meal plan / receptionist | No UI/API exists; repositories support it but services must reject if referenced. |

Cascade implementation is explicit inside one `database.transaction`, replacing the DB `ON DELETE CASCADE` behavior. No storage-level cascade triggers exist.

### 3.6 Uniqueness and normalization

| Field | Normalization | Scope |
|---|---|---|
| `receptionists.username` | trim, lowercase | Global |
| `receptionists.email` | trim, lowercase | Global |
| `students.rollNo` | trim, lowercase compare | Global |
| `rooms.roomNo` | trim, lowercase compare | Global |
| `payments.receiptNo` | trim, uppercase compare | Global |
| `messAttendance (studentId, date, mealType)` | enum normalized | Global |
| `feeRecords (studentId, feeType, monthYear)` | used only for mess generation lookup | Not a stored unique constraint; generation is guarded by §5 BF-02 |

Stored display values preserve the user's casing where the current app does (roll number, room number, names); comparison keys are normalized. The current MySQL default collation is effectively case-insensitive for these fields, so this matches behavior.

### 3.7 Default and seed data

Seed is applied **only when `hostel_ms_db` does not exist**. It mirrors `database/seed.sql` exactly and adds no receptionist (preserving the current no-default-login behavior).

```js
students: [
  { id: 1, rollNo: "CS2024001", fullName: "Rahul Sharma",
    email: "rahul@college.edu", phone: "9876543210", course: "B.Tech CSE" },
  { id: 2, rollNo: "CS2024002", fullName: "Priya Patel",
    email: "priya@college.edu", phone: "9876543211", course: "B.Tech ECE" }
],
rooms: [
  { id: 1, roomNo: "A-101", block: "Block A", capacity: 2, status: "available" },
  { id: 2, roomNo: "A-102", block: "Block A", capacity: 2, status: "available" },
  { id: 3, roomNo: "B-201", block: "Block B", capacity: 3, status: "available" }
],
mealPlans: [
  { id: 1, planName: "Standard", monthlyRate: 4500.00, perMealRate: 50.00 },
  { id: 2, planName: "Premium",  monthlyRate: 6000.00, perMealRate: 65.00 }
],
roomAllocations: [], messAttendance: [], feeRecords: [], payments: [], receptionists: []
```

Seed behavior:

- `sequences` set to the highest seeded IDs.
- `seedVersion = 1`, `seededAt` set.
- No receptionist is seeded. The login page already offers "Create an account"; add a first-run hint only (copy, not behavior).
- If the user deletes all records, the database still exists and **must not reseed**.
- Resetting to seed is an explicit, confirmed destructive action that creates an auto-backup first.

### 3.8 Serialization conventions

- Storage: camelCase internal fields.
- View models returned by services: snake_case to match current API JSON and minimize page edits.
- `null` is used for optional empty values; `undefined` is never serialized.
- Money: numbers (not strings) with 2-decimal rounding.
- Dates: local calendar dates as strings; no timezone conversion for `fromDate`, `attendanceDate`, `paymentDate`, `dueDate`.
- Timestamps: ISO 8601 UTC strings.
- Enums: lowercase strings exactly as in the existing Java enums.
- `present`: boolean.

### 3.9 Storage size estimate

Seed data is under 5 KB. Realistic campus usage (hundreds of students, thousands of attendance rows, hundreds of fees/payments) remains well below the typical 5 MB `localStorage` quota. Attendance is the largest collection; at ~120 bytes/row, ~20,000 rows is about 2.4 MB. Quota handling is still mandatory (§7).

---

## 4. Business Logic Migration Mapping

### 4.1 Controller → frontend replacement

| Existing controller | Responsibilities | Frontend replacement | UI consumer |
|---|---|---|---|
| `AuthController` | Signup, login, current profile | `authService.signup`, `authService.login`, `authService.getCurrentReceptionist`; `sessionService` | `AuthContext`, `LoginPage`, `SignupPage` |
| `StudentController` | List/get/create/update/delete students | `studentService.listStudents`, `getStudent`, `createStudent`, `updateStudent`, `deleteStudent` | `StudentsPage`, `RoomsPage`, `MessPage`, `FeesPage`, `ReportsPage` |
| `RoomController` | Room list, available list, create, assign, allocations | `roomService.listRooms`, `listAvailableRooms`, `createRoom`; `allocationService.assignRoom`, `listAllocations` | `RoomsPage`, `ReportsPage` |
| `MessController` | Plans, attendance, bill, generate fee | `messService.listMealPlans`, `recordAttendance`, `listAttendance`, `calculateBill`, `generateMessFee` | `MessPage`, `FeesPage` indirectly |
| `FeeController` | Fee list/payable/create, payments, receipt | `feeService.listFees`, `listPayableFees`, `createFee`, `recordPayment`, `listPayments`, `getReceipt` | `FeesPage`, `ReportsPage` |
| `ReportController` | Student/occupancy/payment reports | `reportService.studentReport`, `occupancyReport`, `paymentReport` | `ReportsPage` |
| `RootController` | `/`, `/health` | `dataService.getAppInfo`, `dataService.healthCheck` (optional) | Not displayed; used by recovery diagnostics only |

### 4.2 Service → frontend replacement

| Existing service | Existing logic | Frontend replacement | Notes |
|---|---|---|---|
| `AuthService` | Signup validation/uniqueness, BCrypt hash, login, profile | `authService` + `domain/password.js` | PBKDF2 replaces BCrypt; same messages/flow. |
| `JwtService` | Issue/parse HS256 JWT, 24 h expiry | `sessionService` | Random session ID + `expiresAt`; no JWT. |
| `FeeService` | Fee DTOs, payable list, create, payment, status recompute, receipts | `feeService` | Uses repository sums; same calculations. |
| `FeeHelperService` | Paid total per fee, balance due | `feeService.computePaidTotal`, `computeBalanceDue` (or private helpers) | Pure derivations from payments. |
| `MessBillingService` | Month parsing, meal count, rate selection, bill, fee creation/update | `messService.calculateBill`, `generateMessFee` | Deterministic rate + safe regeneration (§5). |
| (none — controller logic) | Student CRUD and room CRUD lived in controllers | `studentService`, `roomService`, `allocationService` | Logic extracted into services to keep pages thin. |

### 4.3 Repository → frontend replacement

| Existing repository | Methods used today | Frontend repository | Equivalent helpers |
|---|---|---|---|
| `StudentRepository` | `findAll`, `findById`, `findByRollNo`, `save`, `delete`, `count` | `studentRepository` | `list`, `findById`, `findByRollNo`, `insert`, `update`, `remove`, `count` |
| `RoomRepository` | `findAll`, `findById`, `findByStatusOrderByRoomNoAsc`, `save`, `count` | `roomRepository` | `list`, `findById`, `findByRoomNo`, `findByStatus`, `insert`, `update`, `count` |
| `RoomAllocationRepository` | `findAll`, `save`, `count` | `allocationRepository` | `list`, `findById`, `findActiveByStudentId`, `findActiveByRoomId`, `countActiveByRoomId`, `insert`, `removeByStudentId` |
| `ReceptionistRepository` | `findById`, `findByUsername`, `findByEmail`, `existsByUsername`, `existsByEmail`, `save` | `receptionistRepository` | Same semantics, case-insensitive lookup. |
| `FeeRecordRepository` | `findAll`, `findById`, `findByStudentIdOrderByIdDesc`, `findByStatusInOrderByIdDesc`, `findByStudentIdAndFeeTypeAndMonthYear`, `save`, `count` | `feeRepository` | `listNewestFirst`, `findById`, `listByStudentId`, `listByStatuses`, `findByStudentTypeMonth`, `insert`, `update`, `removeByStudentId` |
| `PaymentRepository` | `findAllByOrderByIdDesc`, `sumPaidByFeeId`, `sumAllPaid`, `findById`, `save` | `paymentRepository` | `listNewestFirst`, `listByFeeId`, `sumByFeeId`, `sumAll`, `findById`, `insert`, `removeByFeeIds` |
| `MessAttendanceRepository` | `findByStudentIdOrderByAttendanceDateDesc`, `findAllByOrderByAttendanceDateDesc`, `countMealsAttended`, `save` | `attendanceRepository` | `listByDateDesc`, `listByStudentId`, `findByComposite`, `countPresentInMonth`, `insert`, `removeByStudentId` |
| `MealPlanRepository` | `findAll` | `mealPlanRepository` | `list` ordered by ID, `first` (lowest ID), `findById` |

### 4.4 Entity / enum / DTO → frontend replacement

| Existing entity | Storage collection | Service owner | View model mapper |
|---|---|---|---|
| `Student` | `students` | `studentService` | `toStudentDto` |
| `Room` | `rooms` | `roomService` | `toRoomDto` |
| `RoomAllocation` | `roomAllocations` | `allocationService` | `toAllocationDto` (adds `room_no`) |
| `Receptionist` | `receptionists` | `authService` | `toReceptionistProfile` (never includes hash) |
| `FeeRecord` | `feeRecords` | `feeService` | `toFeeDto`, `toPayableFeeDto` |
| `Payment` | `payments` | `feeService` | `toPaymentDto` |
| `MessAttendance` | `messAttendance` | `messService` | `toAttendanceDto` |
| `MealPlan` | `mealPlans` | `messService` / repository | `toMealPlanDto` |

| Existing enum | Replacement |
|---|---|
| `FeeStatus.pending/paid/partial` | `FEE_STATUS` constant + validator |
| `FeeType.hostel/mess/other` | `FEE_TYPE` constant + validator |
| `MealType.breakfast/lunch/dinner` | `MEAL_TYPE` constant + validator |
| `RoomStatus.available/occupied/maintenance` | `ROOM_STATUS` constant + validator |

| Existing DTO | Frontend replacement |
|---|---|
| `AuthDtos.SignupRequest` | `authService.signup` input (accepts snake_case and camelCase aliases) |
| `AuthDtos.LoginRequest` | `authService.login({ username, password })` |
| `AuthDtos.ReceptionistProfile` | `toReceptionistProfile` → `{ id, full_name, email, username, phone }` |
| `AuthDtos.AuthResponse` | `authService` returns `{ receptionist, session }`; `AuthContext` stores the session |
| `FeeDtos.FeeCreateRequest` | `feeService.createFee` input (normalizes snake_case) |
| `FeeDtos.FeeResponse` | `feeService` → `{ id, student_id, fee_type, amount, due_date, month_year, status, student_name, amount_paid, balance_due }` |
| `FeeDtos.PayableFeeResponse` | `feeService.listPayableFees` → `{ id, student_id, student_name, fee_type, amount, amount_paid, balance_due, status, due_date, month_year }` |
| `FeeDtos.PaymentCreateRequest` | `feeService.recordPayment` input |
| `FeeDtos.PaymentResponse` | `feeService` → `{ id, fee_record_id, amount_paid, payment_date, mode, receipt_no }` |
| `MessAttendanceRequest` | `messService.recordAttendance` input (normalizes snake_case) |
| `MessBillResponse` | `messService.calculateBill` → `{ student_id, month_year, meals_attended, per_meal_rate, total_amount }` |

### 4.5 API endpoint → service function mapping

All endpoints lose their HTTP semantics. Services are synchronous in-memory operations wrapped by a single atomic storage write; functions may be declared `async` only where Web Crypto is used (`signup`, `login`, password verification) or to keep page call sites consistent.

| # | Method | Existing endpoint | Auth | Frontend replacement | Return shape |
|---|---|---|---|---|---|
| 1 | GET | `/` | No | `dataService.getAppInfo()` (optional) | `{ message, docs }` equivalent |
| 2 | GET | `/health` | No | `dataService.healthCheck()` | `{ status: "ok" }` or storage status |
| 3 | POST | `/api/auth/signup` | No | `authService.signup(payload)` | `{ receptionist, session }`; auto-login |
| 4 | POST | `/api/auth/login` | No | `authService.login({ username, password })` | `{ receptionist, session }` |
| 5 | GET | `/api/auth/me` | Yes | `authService.getCurrentReceptionist()` | receptionist profile |
| 6 | GET | `/api/students` | Yes | `studentService.listStudents()` | `Student[]` sorted by ID |
| 7 | GET | `/api/students/{id}` | Yes | `studentService.getStudent(id)` | `Student` or 404-equivalent |
| 8 | POST | `/api/students` | Yes | `studentService.createStudent(payload)` | created `Student` |
| 9 | PUT | `/api/students/{id}` | Yes | `studentService.updateStudent(id, payload)` | updated `Student` |
| 10 | DELETE | `/api/students/{id}` | Yes | `studentService.deleteStudent(id)` | `undefined` (void) |
| 11 | GET | `/api/rooms` | Yes | `roomService.listRooms()` | `Room[]` sorted by `room_no` |
| 12 | GET | `/api/rooms/available` | Yes | `roomService.listAvailableRooms()` | `Room[]` with capacity remaining |
| 13 | POST | `/api/rooms` | Yes | `roomService.createRoom(payload)` | created `Room` |
| 14 | POST | `/api/rooms/assign` | Yes | `allocationService.assignRoom(payload)` | allocation + `room_no` |
| 15 | GET | `/api/rooms/allocations` | Yes | `allocationService.listAllocations()` | allocation DTOs |
| 16 | GET | `/api/mess/plans` | Yes | `messService.listMealPlans()` | `MealPlan[]` ordered by ID |
| 17 | POST | `/api/mess/attendance` | Yes | `messService.recordAttendance(payload)` | created attendance DTO |
| 18 | GET | `/api/mess/attendance` | Yes | `messService.listAttendance({ studentId })` | attendance DTOs, date desc |
| 19 | GET | `/api/mess/bill/{studentId}/{monthYear}` | Yes | `messService.calculateBill(studentId, monthYear)` | `MessBillResponse` |
| 20 | POST | `/api/mess/bill/{studentId}/{monthYear}/generate` | Yes | `messService.generateMessFee(studentId, monthYear)` | `{ fee_record_id, amount, status }` |
| 21 | GET | `/api/fees` | Yes | `feeService.listFees({ studentId })` | `FeeResponse[]`, newest first |
| 22 | GET | `/api/fees/payable` | Yes | `feeService.listPayableFees()` | `PayableFeeResponse[]` |
| 23 | POST | `/api/fees` | Yes | `feeService.createFee(payload)` | created `FeeResponse` |
| 24 | POST | `/api/fees/payments` | Yes | `feeService.recordPayment(payload)` | created `PaymentResponse` |
| 25 | GET | `/api/fees/payments` | Yes | `feeService.listPayments()` | `PaymentResponse[]`, newest first |
| 26 | GET | `/api/fees/receipts/{paymentId}` | Yes | `feeService.getReceipt(paymentId)` | `PaymentResponse` |
| 27 | GET | `/api/reports/students` | Yes | `reportService.studentReport()` | `{ total_students, students }` |
| 28 | GET | `/api/reports/occupancy` | Yes | `reportService.occupancyReport()` | `{ total_rooms, occupied_rooms, available_rooms, active_allocations }` |
| 29 | GET | `/api/reports/payments` | Yes | `reportService.paymentReport()` | existing payment report keys |

All authenticated replacements first call `sessionService.requireValidSession()` (or are only reachable behind `ProtectedRoute`). Services do not trust the UI; entity operations remain callable only through the protected app shell.

`GET /students/{id}`, `GET /mess/plans`, and `GET /fees/receipts/{paymentId}` are currently unused by the UI but are implemented for parity and future use.

### 4.6 Detailed workflow mappings

#### 4.6.1 Receptionist signup

Existing behavior:

1. Trim full name, email, username.
2. Reject empty full name/email/username.
3. Reject duplicate username (`existsByUsername`), then duplicate email.
4. BCrypt-hash password.
5. Save active receptionist.
6. Issue 24 h JWT and return profile.

Replacement:

1. Normalize and validate full name (1–100), email (format, ≤100), username (3–50), password (6–100), phone (≤15).
2. In one transaction, check case-insensitive username and email uniqueness.
3. Derive PBKDF2 hash with random 16-byte salt.
4. Insert `active: true`.
5. Create session (`expiresAt = now + 24 h`), store in `hostel_auth`.
6. Return `{ receptionist: { id, full_name, email, username, phone }, session }`.
7. AuthContext sets user and navigates to `/students`.

Errors: same user-facing messages as today, with em dash wording preserved.

#### 4.6.2 Login and current user

- Look up username case-insensitively; generic "Invalid username or password" if absent or hash mismatch.
- Reject `active !== true` with "Account is deactivated".
- Create session on success.
- On app mount, AuthContext calls `getCurrentReceptionist()`:
  - read session; missing/expired/malformed → clear session, unauthenticated.
  - user deleted or inactive → clear session, unauthenticated.
  - valid → refresh session's receptionist snapshot from the database.
- No JWT, token introspection, or network call.

#### 4.6.3 Student CRUD and cascade delete

- **List:** all students sorted ascending by `id`.
- **Get:** throw `NOT_FOUND` ("Student not found") if absent.
- **Create:** validate required/length; unique roll number; insert; return DTO.
- **Update:** find; partial update of provided fields; validate; re-check roll uniqueness **excluding self** (fixes BF-06); update `updatedAt`.
- **Delete:** transaction:
  1. verify student exists;
  2. collect fee IDs for student;
  3. delete payments for those fees;
  4. delete fee records, attendance, allocations for the student;
  5. delete student.
  Mirrors DB `ON DELETE CASCADE`.
- No student detail page; all DTO fields still returned.

#### 4.6.4 Room create and management

- **List:** all rooms sorted by normalized `roomNo`.
- **Available:** rooms with `status === "available"` **and** active allocation count < capacity (corrective; §5 BF-03/BF-05).
- **Create:** validate room number (required, ≤10, unique), block (≤20), capacity (integer ≥ 1, default 2), status (enum, default `available`).
- No update/delete/maintenance endpoint is added, matching current scope.

#### 4.6.5 Room assignment and allocation listing

Replacement `assignRoom({ studentId, roomId, fromDate })`:

1. Validate required numeric IDs and valid `fromDate`.
2. Student must exist.
3. Room must exist and not be `maintenance`.
4. Compute active allocations for that student; reject if any (prevents one student in two rooms).
5. Compute active allocations for the room; reject if `count >= capacity`.
6. Insert allocation with `toDate = null`.
7. Recompute room status: `occupied` when active count equals capacity, otherwise `available` (unless `maintenance`).
8. Return `{ id, student_id, room_id, from_date, to_date, room_no }`.

Allocation listing returns all rows in insertion order, each with resolved `room_no`; unknown rooms yield no `room_no`, matching current behavior.

#### 4.6.6 Mess attendance

- **Record:** validate student exists, valid date, meal enum; reject if `(studentId, date, mealType)` already exists with "Attendance already recorded for this student, date, and meal." (friendly replacement for the DB constraint).
- `present` defaults `true`; persisted as boolean.
- **List:** optional `studentId` filter now takes a proper JS parameter (no `student_id` query key); date descending; ties by ID descending for determinism.
- **Meal plans:** ordered by ID ascending.

#### 4.6.7 Monthly bill and mess-fee generation

`calculateBill(studentId, monthYear)`:

1. Validate student exists (corrective; old endpoint returned a zero bill for unknown IDs).
2. Validate month format `YYYY-MM`.
3. Count attendance rows where `studentId` matches, `attendanceDate.startsWith(monthYear)`, and `present === true`.
4. Select per-meal rate:
   - first meal plan **ordered by ID ascending** with a non-null `perMealRate`;
   - fallback `50` (existing fallback).
   - This makes the previous unordered `findAll().findFirst()` deterministic (BF-10). With seed data, the result remains ₹50 (Standard).
5. `totalAmount = roundMoney(meals × rate)`.
6. Return `{ student_id, month_year, meals_attended, per_meal_rate, total_amount }`.

`generateMessFee(studentId, monthYear)`:

1. Calculate bill (which validates student/month).
2. Find existing fee by `(studentId, "mess", monthYear)`.
3. If none: insert fee `{ amount: bill.total_amount, status: "pending", dueDate: null }`; return its ID/amount/status.
4. If exists and **has no payments and status is `pending`**: update amount; return.
5. If exists with any payment or non-pending status:
   - If the newly calculated amount equals the current amount, return the existing record unchanged (idempotent).
   - Otherwise throw `CONFLICT` with a message explaining that a paid/partially paid mess fee will not be overwritten and that the bill is informational. This prevents the confirmed corruption in §5 BF-02.
6. Never duplicate fee records for the same student/type/month through this service.

#### 4.6.8 Fee creation and payable listing

`createFee({ studentId, feeType, amount, dueDate, monthYear })`:

- Student exists.
- Fee type is a valid enum.
- Amount is finite and > 0 (corrective; §5 BF-9).
- `dueDate` valid or `null`.
- `monthYear` valid `YYYY-MM` or `null`; required format when provided (corrective).
- Always insert with `status = "pending"`.

`listFees({ studentId })`:

- Without filter: all fees newest ID first.
- With filter: fees for that student newest ID first.
- Each DTO includes resolved `student_name`, `amount_paid`, `balance_due`, status, due date, month.

`listPayableFees()`:

- Fees with status `pending` or `partial` and computed balance > 0.
- Newest ID first.
- Includes student name and computed paid/balance.

#### 4.6.9 Payments and receipts

`recordPayment({ feeRecordId, amountPaid, paymentDate, mode, receiptNo })`:

1. Fee exists.
2. Amount is finite and > 0.
3. Amount ≤ current balance; otherwise error `"Payment exceeds balance due (₹X)"` (existing wording style).
4. Balance ≤ 0 → `"This fee is already fully paid"`.
5. `paymentDate` valid; `mode` defaults `cash`.
6. Receipt supplied or generated uniquely.
7. Insert payment.
8. Recompute paid total; status: `paid` if paid ≥ amount, `partial` if paid > 0, else `pending`.
9. Update fee `updatedAt`.
10. Return payment DTO.

`listPayments()`: newest ID first.
`getReceipt(paymentId)`: payment DTO or `NOT_FOUND` ("Payment not found").
No delete/refund endpoint is added.

#### 4.6.10 Reports

`studentReport()`:

- `{ total_students, students: [{ id, roll_no, full_name, course }] }` for every student (ID order).

`occupancyReport()`:

- `total_rooms` = all rooms.
- `occupied_rooms` = rooms with status `occupied`.
- `available_rooms` = rooms with status `available` and capacity remaining.
- `active_allocations` = count of active allocations (`toDate` null or ≥ today), fixing the old unfiltered count.
- Room statuses remain synchronized by allocation service, so status counts and active counts agree.

`paymentReport()`:

- `pending_fees`, `paid_fees`, `partial_fees` counts.
- `total_billed` = sum of fee amounts.
- `pending_amount` = sum of balances for pending/partial.
- `paid_amount` / `total_collected` = sum of all payments.
- `paid_fees_amount` = sum of fully paid fee amounts (preserved key, unused by UI).
- `recent_payments` = 10 newest payments `{ id, receipt_no, amount_paid, payment_date, mode }`.
- All money rounded to 2 decimals.

---

## 5. Bug Fix Strategy

The migration will preserve current behavior by default. The corrections below are deliberate, narrow, and explicitly documented. Every one is implemented in a service and covered by a verification case. No correction changes the UI layout or adds a module.

### 5.1 Required corrections

| ID | Defect in current app | Existing behavior | Migrated behavior | Why |
|---|---|---|---|---|
| **BF-01** | Negative or invalid payment amounts | `amountPaid` only checked against balance. `null` can raise an NPE/500; a negative value is stored and corrupts totals. | Reject non-finite, ≤ 0, or > balance amounts with a 400-equivalent message. Reject null/missing amounts before calculation. | Prevents balance/status corruption and server-style crashes. |
| **BF-02** | Paid mess fees overwritten | `generateMessFee` updates `amount` on any existing fee, including paid/partial ones, without reconciling payments or status. | Update an existing pending fee only when it has no payments. If it has payments or is non-pending, return unchanged when the amount matches; otherwise refuse with a conflict message. | Prevents silent financial corruption while keeping regeneration idempotent. |
| **BF-03** | Room capacity violations | First allocation marks the room `occupied`; capacity is never enforced; a 3-bed room cannot accept a second student. | Assignment is allowed while active allocations < capacity. Room status becomes `occupied` only when full. Available rooms are those with remaining capacity and non-maintenance status. | Enforces the `capacity` field the schema and UI already expose. |
| **BF-04** | Invalid or duplicate allocations | Student existence not checked; same student can be assigned to multiple rooms; no duplicate guard. | Require existing student and room; reject maintenance rooms; reject any second active allocation for the same student; reject over-capacity rooms. | Prevents dangling references and contradictory assignments. |
| **BF-05** | Incorrect active occupancy | `active_allocations` counts every allocation row, ignoring `to_date`; available rooms rely only on status. | Count only active allocations (`toDate` null or ≥ today); derive availability with capacity remaining; keep room status synchronized. | Makes the report and available list internally consistent. |
| **BF-06** | Duplicate student and room records | Student roll uniqueness checked only on create; room number never checked in code; updates rely on generic DB errors. | Case-insensitive uniqueness checks on create and update (excluding self), with clear conflict messages; same for room numbers. | Matches existing DB constraints but provides deterministic, friendly errors. |
| **BF-07** | Duplicate attendance errors | DB unique constraint yields "Could not save data"; UI shows a generic failure. | Pre-check the composite key and return "Attendance already recorded for this student, date, and meal." | Preserves the rule with an actionable message. |
| **BF-08** | Filtering parameters ignored | Frontend sends `student_id`; backend expects `studentId`; optional binding silently returns all rows. | Service APIs accept a proper `studentId` argument; page calls pass the value directly. No query-key translation layer remains. | Fixes fee and attendance filtering and removes a whole class of HTTP-binding bugs. |

### 5.2 Additional confirmed corrections

These defects were identified in Phase 1 and are corrected because they directly affect the data model being ported.

| ID | Defect | Existing behavior | Migrated behavior | Compatibility note |
|---|---|---|---|---|
| **BF-09** | Fee amount validation | No backend validation; zero/negative amounts accepted if DB accepts them; UI min is 0. | Fee amount must be finite and > 0. Payment amount must be finite and > 0. | Rejects data that would make balances meaningless. UI message added; no layout change. |
| **BF-10** | Nondeterministic meal rate | `mealPlanRepository.findAll().findFirst()` uses unspecified order. | Use the lowest-ID plan with a non-null per-meal rate, fallback ₹50. | With seed data the rate remains ₹50 (Standard), so current results do not change. |
| **BF-11** | Unknown student bills | Bill/generate for a nonexistent student returns a zero bill. | Throw `NOT_FOUND` ("Student not found"). | Prevents orphaned fee attempts; UI already selects valid students. |
| **BF-12** | Month/fee date validation | Mess bill validates `YYYY-MM`; fee `month_year` is free text; dates rely on DB parsing. | Validate `YYYY-MM` when month is provided; validate ISO dates; reject invalid values before write. | Improves reliability without changing valid workflows. |
| **BF-13** | Receipt generation | `UUID` substring (8 hex chars) can theoretically collide; DB uniqueness then produces a generic error. | Generate from `crypto.getRandomValues`, retry up to 10 times on collision, then fail clearly. | Same receipt format and length. |
| **BF-14** | UI error handling gaps | Rooms/Mess loads and student delete can produce unhandled rejections; messages mention server/port 8000. | All service calls are wrapped in try/catch; messages never mention backend/network. | Copy changes only; behavior is the same or clearer. |

### 5.3 Preserved behaviors (not changed)

- Student list sorted by ID ascending; room list by room number; attendance by date descending; fees/payments newest first.
- Mess bill = present meals in calendar month × per-meal rate.
- Payment status recomputation: `paid` / `partial` / `pending`.
- Payable list excludes fully paid or zero-balance fees.
- Student delete cascades to all dependent records.
- All authenticated receptionists have full access; no per-user ownership.
- No admin/manager/student roles, no new modules.
- No student search/pagination, no fee edit/delete, no checkout, no meal-plan UI, no receipt UI; these remain out of scope.
- Existing route paths, sidebar labels, page headers, form fields, table columns, and CSS classes remain.
- Seed data content remains identical (2 students, 3 rooms, 2 meal plans, no receptionist).

### 5.4 Impact of the room-capacity correction (needs explicit acknowledgement)

This is the only correction that visibly changes an existing workflow:

- **Before:** assigning any student instantly sets the room to `occupied`; no second student can be assigned even if capacity is 3.
- **After:** a room accepts students up to its capacity; it shows `available` while space remains and `occupied` when full.
- **Data impact:** none for the current seed (there are no allocations). Imported data with a room already `occupied` and fewer active allocations than capacity will be normalized to `available` during import with a warning.
- **UI impact:** the Rooms table still shows Room, Block, Capacity, Status. Existing available count becomes correct. No new columns are required; an optional "Occupied Beds" column could be added later but is not part of this plan.

If strict parity is preferred over the capacity fix, BF-03 can be deferred; however this would keep a confirmed defect and is **not** recommended.

---

## 6. Authentication Design

### 6.1 Scope and model

- One role only: **receptionist**.
- Signup, login, logout, current-user retrieval, session persistence, and protected routes.
- No backend, JWT, cookies, OAuth, or server session.
- No password reset, email verification, user administration, or role management (these do not exist today).
- Authentication is functional for this academic/local app but **not production security**. All data and hashes are readable by any script on the origin.

### 6.2 Password hashing

Use the browser-native **Web Crypto API**:

| Parameter | Value |
|---|---|
| Algorithm | PBKDF2 |
| Hash | SHA-256 |
| Iterations | 210,000 |
| Salt | 16 random bytes via `crypto.getRandomValues` |
| Derived key | 32 bytes |
| Encoding | Base64 |
| Stored format | `pbkdf2-sha256$210000$<saltB64>$<hashB64>` |
| Verify | Re-derive with the stored salt/iterations and compare byte arrays |

Notes:

- `crypto.subtle` requires a secure context. `http://localhost` and `http://127.0.0.1` qualify. If the app is later served over plain HTTP on a LAN address, hashing will be unavailable; the app must show a clear configuration error rather than storing plaintext. Document this in the README.
- Each user has a unique salt; identical passwords produce different hashes.
- Password hashes never leave the local database; session objects and UI profiles omit them.
- Constant-time comparison is not available in the Web Crypto API; a straightforward byte comparison is acceptable for this local model and is documented as a limitation.
- Iteration count is stored per hash, allowing future increases without breaking existing users.

### 6.3 Signup flow

1. `SignupPage` submits `{ full_name, email, username, password, phone }`.
2. `authService.signup` normalizes:
   - full name trimmed;
   - email trimmed/lowercased;
   - username trimmed;
   - phone trimmed or `null`.
3. Validation:
   - full name required, ≤100;
   - email required, valid format, ≤100;
   - username required, 3–50;
   - password required, 6–100;
   - phone optional, ≤15.
4. Within `database.transaction`:
   - reject duplicate username (case-insensitive) with `"Username already taken — try a different username"`;
   - reject duplicate email (case-insensitive) with `"Email already registered — use another email or sign in"`;
   - hash password (async step performed **before** opening the synchronous write transaction);
   - insert active receptionist.
5. Create session and persist to `hostel_auth`.
6. Return profile + session; `AuthContext` updates and navigates to `/students`.
7. Failure shows the existing inline auth error panel.

### 6.4 Login flow

1. Normalize username by trimming.
2. Look up case-insensitively.
3. If absent or password verification fails: `"Invalid username or password"` (same generic message for both).
4. If `active !== true`: `"Account is deactivated"`.
5. Create a new session (replacing any previous one) and persist.
6. Return profile + session; navigate to the attempted route or `/students`.

### 6.5 Session envelope

Stored under `hostel_auth`:

```js
{
  version: 1,
  sessionId: "<32 random bytes, base64url>",
  receptionistId: 1,
  receptionist: {
    id: 1,
    full_name: "…",
    email: "…",
    username: "…",
    phone: "…"
  },
  issuedAt: 1760000000000,
  expiresAt: 1760086400000
}
```

- **TTL:** 24 hours, matching the current JWT expiration.
- **Persistence:** survives refresh and browser restart until expiry/logout.
- **Refresh:** each successful `getCurrentReceptionist()` validates expiry, re-reads the user, and updates the profile snapshot. It may optionally extend the TTL only if a future requirement asks for sliding sessions; default is a fixed expiry to mirror the JWT.
- **Logout:** remove `hostel_auth`; never touches `hostel_ms_db`.
- **Session ID:** random and meaningless outside this browser; stored for future audit/debug use, not used as a password.

### 6.6 Current-user retrieval

`authService.getCurrentReceptionist()`:

1. Read and parse session; invalid JSON or shape → clear and throw `SESSION_EXPIRED`.
2. `expiresAt <= Date.now()` → clear and throw `SESSION_EXPIRED`.
3. Look up `receptionistId`; missing or `active !== true` → clear and throw.
4. Return `{ id, full_name, email, username, phone }`.

`AuthContext` maps this to the existing public API: `receptionist`, `isAuthenticated`, `loading`, `login`, `signup`, `logout`. The `token` field is no longer meaningful; internal auth code and `ProtectedRoute` do not need it. Pages currently do not reference `token` directly.

### 6.7 Legacy session handling

Existing browsers may contain:

```js
hostel_auth = { token: "<JWT>", receptionist: { ... } }
```

That JWT cannot be validated without the Spring secret and must not be trusted. On bootstrap:

1. If parsed value has `token` and no `version`/`expiresAt`, treat it as legacy.
2. Remove `hostel_auth`.
3. Set `hostel_ms_notice = { type: "session-expired", message: "Your previous server session is no longer valid. Please sign in again." }`.
4. Continue unauthenticated; the login page shows the notice once and clears it.

No data loss occurs; only the obsolete session is discarded.

### 6.8 Protected routes

`ProtectedRoute` continues to use `isAuthenticated` and `loading` from `AuthContext`:

- loading → "Checking session..." (existing UI);
- unauthenticated → `<Navigate to="/login" state={{ from: location.pathname }} replace />`;
- authenticated → render children.

`AuthProvider` boot sequence:

1. Run storage bootstrap (seed/migrate/quarantine).
2. Read and validate session.
3. Set `loading = false`.
4. Mount routes.

### 6.9 Error messages and codes

| Situation | Code | User message |
|---|---|---|
| Missing signup fields | `VALIDATION_ERROR` | Existing field-specific messages, e.g. "Full name is required" |
| Duplicate username | `CONFLICT` | "Username already taken — try a different username" |
| Duplicate email | `CONFLICT` | "Email already registered — use another email or sign in" |
| Wrong login | `AUTH_INVALID` | "Invalid username or password" |
| Inactive account | `AUTH_INACTIVE` | "Account is deactivated" |
| Expired/missing session | `SESSION_EXPIRED` | "Your session has expired. Please sign in again." |
| Storage unavailable | `STORAGE_UNAVAILABLE` | "Browser storage is unavailable. Enable site storage and reload." |
| Corrupt database | `STORAGE_CORRUPT` | "Saved data could not be read. Use recovery options before continuing." |

### 6.10 Authentication limitations to document

- Anyone with browser access can inspect or edit the database and hashes.
- Clearing site data deletes all application data and users.
- No brute-force protection, account lockout, password reset, or audit log.
- Sessions are not invalidated server-side; logout is local only.
- XSS on the origin would compromise credentials; React escaping reduces but does not eliminate this class of risk.
- Data is scoped to the exact origin (scheme + host + port). Changing from `localhost:5173` to `127.0.0.1:5173` or another port shows a different, empty database. Fix the dev port and document this.

---

## 7. Data Migration and Safety

### 7.1 Bootstrap sequence

Every app start runs the same idempotent sequence:

```
1. Probe localStorage (read/write/remove a temporary key).
   └─ unavailable → show blocking Storage Recovery screen; do not initialize.
2. Read hostel_ms_db.
   ├─ absent → create v1 database with seed data.
   ├─ present but unparsable → quarantine raw value; show Recovery screen.
   ├─ present but wrong shape → quarantine; show Recovery screen.
   └─ present → continue.
3. If schemaVersion < current → create auto-backup, run migrations, re-validate.
4. If schemaVersion > current → block with "Data was created by a newer version"; do not migrate down.
5. Validate referentials/uniqueness/derived statuses; report warnings, never rewrite silently.
6. Read hostel_auth; validate/migrate legacy session.
7. Render app.
```

The app never auto-seeds over an existing key, even if the key contains empty collections.

### 7.2 Seed-data behavior

- Seed only when `hostel_ms_db` is absent.
- Seed content exactly mirrors `database/seed.sql`.
- No receptionist is created; first-run signup is required, as today.
- `seedVersion` prevents reapplication.
- "Reset to seed" is manual and destructive:
  1. confirm with an explicit warning (students, rooms, attendance, fees, payments, and users will be replaced);
  2. write an auto-backup;
  3. write a fresh v1 seeded database;
  4. clear `hostel_auth` (the old user no longer exists);
  5. navigate to `/login`.
- A smaller "Clear sample data only" action is not part of this plan; it risks confusing semantics.

### 7.3 Existing browser data handling

Current app data in localStorage is limited to `hostel_auth` (JWT + profile). No business data exists in the browser today. Handling:

- Legacy JWT session: discard with a one-time notice (§6.7). It cannot be verified locally.
- Any unknown keys are left untouched. The app never enumerates or deletes unrelated origin data.
- If a future pre-release version wrote `hostel_ms_db` under an older schema, migrations handle it.
- No attempt is made to import MySQL data automatically. See §7.9.

### 7.4 Schema versioning and migrations

- `SCHEMA_VERSION` starts at **1**.
- Migration registry: ordered functions `{ from: 1, to: 2, migrate(db) }`.
- On upgrade:
  1. write current raw database to `hostel_ms_db_backup_auto` (with `lastBackupAt`);
  2. run each migration in order on a cloned object;
  3. set `schemaVersion` to target and `lastMigrationAt`;
  4. validate the result;
  5. write once atomically.
- Any migration error: keep the original database untouched, restore nothing automatically, show a recovery screen with the error and backup availability.
- Downgrade (stored version > app version) is blocked rather than partially interpreting data.
- Migration functions are pure `db → db` and are unit-tested in isolation.
- Initial v1 needs no migration. Example future migrations: add a collection, rename a field, normalize dates.

### 7.5 JSON export

Export is available from a **Data & Backup** card on the Reports page, using existing `.card` and button styles.

Envelope:

```js
{
  format: "hostel-management-backup",
  formatVersion: 1,
  schemaVersion: 1,
  appVersion: "1.0.0",
  exportedAt: "2026-12-03T10:00:00.000Z",
  data: {
    schemaVersion: 1,
    revision: 42,
    meta: { ... },
    sequences: { ... },
    receptionists: [ ... ],   // includes password hashes
    students: [ ... ],
    rooms: [ ... ],
    roomAllocations: [ ... ],
    mealPlans: [ ... ],
    messAttendance: [ ... ],
    feeRecords: [ ... ],
    payments: [ ... ]
  }
}
```

- File name: `hostel-management-backup-YYYY-MM-DD.json`.
- Downloaded via `Blob` + temporary anchor; no network.
- The export includes receptionist password hashes so a restore preserves logins. The UI must warn: "Backup contains hashed login credentials. Store it securely."
- `hostel_auth` is **never** exported.
- Export is offered even when the database is empty, after a successful read.

### 7.6 Import and restore

Import flow:

1. User selects a `.json` file (file input; no upload).
2. Read with `FileReader`/`file.text()`.
3. Guard file size (≤ 10 MB) and parse errors.
4. Validate envelope: `format`, `formatVersion`, `schemaVersion`, `data` object.
5. Structural validation:
   - every required collection is an array;
   - every record has correct primitive types;
   - IDs are positive unique integers;
   - all enums/dates/months/money are valid;
   - required fields and max lengths hold.
6. Referential validation:
   - allocations → students/rooms;
   - attendance → students;
   - fees → students;
   - payments → fees;
   - `payments.feeRecordId` must resolve.
7. Uniqueness validation: usernames, emails, roll numbers, room numbers, receipt numbers, attendance composite keys.
8. Derived normalization: recompute fee statuses and room statuses from payments/active allocations; record warnings.
9. If `schemaVersion` is older, run migrations in memory and re-validate.
10. If newer, reject.
11. Show a confirmation summary: counts per collection, schema version, warnings, and whether the import replaces all data.
12. On confirmation:
    - auto-backup current database;
    - write imported database once;
    - clear session if the current receptionist no longer exists/inactive;
    - reload app state and show success.
13. Any failure before step 12 leaves current data untouched.

Import policy: **replace all** (not merge). Merge semantics introduce ID collisions and ownership ambiguity and are not part of the current app. This is stated in the confirmation dialog.

### 7.7 Malformed-data handling

- Invalid JSON → "This file is not valid JSON." No writes.
- Wrong envelope/format → "This is not a Hostel Management backup file."
- Newer schema → "This backup was created by a newer version of the app."
- Missing/extra collections → reject if required data is absent; ignore unknown extra top-level metadata only if marked safe.
- Invalid record → show the collection and index, e.g. `students[3].rollNo is required`. No partial import.
- Duplicate keys → show the conflicting value.
- Broken references → show the dangling record and target.
- Oversized file → reject with the size limit.
- HTML/script content in strings is stored as text and rendered escaped by React; inputs are still length-limited.

### 7.8 Corrupted or unavailable storage recovery

**Read failure / invalid JSON / shape failure**

1. Copy the raw value to `hostel_ms_db_corrupt_<timestamp>` without deleting the original until the copy succeeds.
2. If copying fails due to quota, keep the original and offer a raw-text download.
3. Show a Recovery screen/banner with:
   - "Download raw data";
   - "Restore last automatic backup" (if present and valid);
   - "Reset to seed data" (destructive, confirmed);
   - "Retry".
4. Never auto-seed or auto-overwrite the corrupt value.

**Storage unavailable** (privacy mode, disabled cookies/site data, SecurityError)

- Blocking screen: explanation + "Retry" + instructions to enable storage for the origin.
- Do not fall back to silent in-memory-only mode, which would look like data loss.
- The app does not claim success if writes fail.

**Quota exceeded**

- `setItem` throws; the attempted transaction is not committed.
- In-memory state remains consistent with the last successful write.
- Banner: "Browser storage is full. Export a backup and remove old data." Include export action.
- No automatic deletion of records.

**Cross-tab concurrency**

- Writes check `revision`; if another tab changed the database since the transaction read it, throw `CONFLICT` and ask the user to reload.
- A `storage` event listener shows a non-blocking "Data changed in another tab. Reload to see the latest." banner.
- Multi-tab simultaneous editing is explicitly unsupported; last-write-wins is prevented by the revision check rather than encouraged.

### 7.9 Existing MySQL data

- No automatic database import exists or is planned in the migration phases.
- If the user needs current production rows preserved, a separate approved step must:
  1. export them to a defined JSON shape (not currently available through the API);
  2. validate them with the same import validator;
  3. map IDs/relationships without collisions.
- The default release starts from the documented seed and local signup.
- This limitation must be stated in the final README.

### 7.10 Prevention of accidental data loss

- No destructive action without an explicit confirmation that names what will be lost.
- Auto-backup before migration, import, and reset.
- Single-key atomic writes; no partial multi-key state.
- Corrupt data is quarantined, not deleted.
- All collection deletes happen inside one transaction; a failure leaves all prior data.
- Export is available even when a write just failed (read path is independent).
- Version mismatch blocks interpretation instead of guessing.
- Browser storage is origin-specific; README documents that the app must always run on the same origin (`http://localhost:5173`).

---

## 8. Migration Phases

Each step is independently verifiable, requires explicit approval before the next, and leaves the application runnable. Until frontend integration (Step 8), existing pages continue to use the backend; local services are verified through tests/dev harnesses. This avoids a half-migrated production path.

Project phase numbering continues after Phase 2:

- **Step 1 = project Phase 3**
- **Step 2 = project Phase 4**
- …
- **Step 10 = project Phase 12**

### Step 1 (Phase 3) — Storage foundation and schema

**Dependencies:** Phase 2 approval.

**Deliverables**

- `domain/constants.js`, `errors.js`, `validators.js`, `money.js`, `dates.js`.
- `storage/keys.js`, `schema.js`, `localStorageAdapter.js`, `database.js`, `migrations.js`.
- Seed factory matching `seed.sql`.
- Storage bootstrap, revision checks, auto-backup hook, corruption quarantine, quota/unavailable errors.
- Storage recovery UI shell (banner/screen) without page rewrites.
- Optional: injectable adapter for in-memory tests.

**Verification**

- Fresh origin seeds exactly 2 students, 3 rooms, 2 meal plans, no receptionist.
- Reload does not reseed.
- Clearing the key and reloading reseeds.
- Corrupt JSON triggers quarantine + recovery, never overwrite.
- Quota simulation does not commit.
- Schema version downgrade is blocked.
- `npm run dev` still runs the existing app (backend unaffected).

**Approval gate:** schema, seed, corruption behavior reviewed.

### Step 2 (Phase 4) — Local authentication

**Dependencies:** Step 1.

**Deliverables**

- `domain/password.js` (PBKDF2), `sessionService.js`, `authService.js`, `receptionistRepository.js`.
- Local `AuthContext` implementation behind the existing public context API.
- Legacy `hostel_auth` invalidation + notice.
- Signup/login/logout/current-user behavior and error messages.
- Protected-route verification.

**Verification**

- Signup creates user, hashes password, auto-logs in.
- Duplicate username/email rejected with existing messages.
- Wrong password and inactive account rejected.
- Refresh and browser restart preserve session until 24 h expiry.
- Logout clears session only; database intact.
- Password hash is not visible in profile/session.
- Legacy JWT session is discarded with notice.
- Protected routes redirect to `/login`; return to intended path after login.

**Approval gate:** auth behavior and local-security limitations accepted.

### Step 3 (Phase 5) — Student and room repositories/services

**Dependencies:** Steps 1–2.

**Deliverables**

- `studentRepository`, `roomRepository`, `studentService`, `roomService`.
- Mappers for `Student`/`Room` DTOs.
- Validation, uniqueness, create/update/list/get, available-room query.
- Cascade delete is implemented here (student service) but fully exercised in Step 6 when fees/payments exist.

**Verification**

- CRUD parity, ID order, room-number order.
- Duplicate roll/room rejected case-insensitively on create and update.
- Auto-ID sequences continue after delete; no reuse.
- Available rooms respect status + capacity.
- Unknown IDs produce `NOT_FOUND`.
- Backend app remains functional (no page swap yet).

**Approval gate:** service APIs and DTO shapes accepted.

### Step 4 (Phase 6) — Room allocation

**Dependencies:** Step 3.

**Deliverables**

- `allocationRepository`, `allocationService`.
- Active-allocation helper, capacity rule, duplicate-student guard, room-status synchronization.
- Allocation DTO with `room_no`.

**Verification**

- Assign to available room succeeds.
- Maintenance/occupied/over-capacity room rejected.
- Same student cannot have two active allocations.
- Capacity 2 room: first student leaves `available`, second makes `occupied`; third rejected.
- Unknown student/room rejected.
- Allocation list resolves room numbers and order.
- No capacity violation possible via service.

**Approval gate:** capacity behavior explicitly accepted (§5.4).

### Step 5 (Phase 7) — Mess attendance and billing

**Dependencies:** Steps 3–4.

**Deliverables**

- `attendanceRepository`, `mealPlanRepository`, `messService`.
- Attendance record/list, duplicate guard, month bill, deterministic rate, mess-fee generation safety.

**Verification**

- Attendance validates student/date/meal.
- Duplicate `(student, date, meal)` gives friendly message.
- List sorted date desc, optional student filter works.
- Bill month filter counts only present meals in month.
- Rate = lowest-ID plan (₹50 seeded); fallback ₹50 if plans empty/null.
- Invalid month rejected.
- Unknown student rejected.
- Generate creates pending mess fee; regenerate with no payments updates amount.
- Existing paid/partial fee is never overwritten; idempotent same-amount case succeeds.
- `meals_attended × rate = total_amount` checks out with rounding.

**Approval gate:** billing and regeneration policy accepted.

### Step 6 (Phase 8) — Fees, payments, and receipts

**Dependencies:** Steps 3–5.

**Deliverables**

- `feeRepository`, `paymentRepository`, `feeService`.
- Fee creation/payable/list, payment recording, receipt lookup, status recomputation.
- Positive-amount, overpayment, null-amount guards.
- Receipt generation and uniqueness retry.
- Student delete cascade across fees/payments verified.

**Verification**

- Create fee validates student/type/amount/dates/month.
- List newest first; student filter works.
- Payable excludes paid/zero-balance.
- Partial payment → `partial`; exact/full → `paid`.
- Overpayment and zero/negative/null rejected.
- Receipt format `RCP-XXXXXXXX`; unique.
- Payment list newest first; receipt lookup works.
- Balance = amount − sum(payments), floored at 0.
- Deleting a student removes all fees/payments; deleting a fee (repo-level) removes payments.

**Approval gate:** financial rules and corrections accepted.

### Step 7 (Phase 9) — Reports

**Dependencies:** Steps 3–6.

**Deliverables**

- `reportService` with student, occupancy, payment reports.
- Active allocation definition used consistently.
- Currency/rounding consistency.

**Verification**

- Student count/list matches store.
- Occupancy totals match room statuses and active allocations.
- `active_allocations` excludes ended allocations.
- Payment report counts/amounts match independent recomputation.
- Recent payments limited to 10, newest first.
- Partially paid fee contributes its remaining balance to pending and its payments to collected.
- Empty database returns zeros and empty lists, never crashes.

**Approval gate:** report values reconciled against seeded/manual scenarios.

### Step 8 (Phase 10) — Frontend integration and API removal

**Dependencies:** Steps 1–7 fully verified.

**Deliverables**

- Replace imports in all pages and `AuthContext` with local services.
- Remove `res.data` unwrapping; services return data directly (or an adapter preserves current shape during a short transition).
- Replace `utils/apiError.js` with `utils/errorMessage.js`; remove server/port text.
- Add Data & Backup card to Reports page.
- Add recovery/quota banner wiring.
- Add first-run signup hint; fix stale footer/docs copy.
- Remove `src/api/client.js`, `VITE_API_URL`, and Vite `/api` proxy.
- Remove `axios` dependency only in the approved cleanup step (Step 9) or here with explicit approval.
- Add `/dev:all` script (see Step 10).
- Optional 404 route.

**Verification**

- Every page uses services; no import from `api/client`.
- Grep confirms no `axios`, `fetch`, `XMLHttpRequest`, `/api`, `localhost:8000`.
- UI markup, labels, tables, forms, routes, and CSS unchanged except approved additions/fixes.
- All module workflows function with the backend stopped.
- Error messages are local and actionable.
- Export/import available and functional.

**Approval gate:** full UI parity review.

### Step 9 (Phase 11) — Backend/database cleanup

**Dependencies:** Step 8 accepted; no remaining runtime dependency; user approval to remove/archive.

**Deliverables (proposed, destructive actions explicitly confirmed)**

- Archive or remove `backend-spring/` and `database/` (recommend `archive/` first, not deletion).
- Remove `VITE_API_URL`, proxy configuration, Axios dependency, and unused server-oriented docs.
- Update `.gitignore` to exclude build output and any archive artifacts.
- Preserve the Phase 1 report and this plan.
- Decide separately (and only with approval) what to do with the 217 committed Eclipse `.metadata` files.
- Preserve or intentionally retire the uncommitted `application.properties` change; it must not be silently lost.

**Verification**

- App runs with no Java/Maven/MySQL installed/running.
- No tracked references to backend ports or API paths in active frontend code.
- Build succeeds from a clean install of the remaining frontend dependencies.
- Git diff reviewed before any deletion/commit; no commit/push during this plan.

**Approval gate:** explicit approval for file removal/archival and any git cleanup.

### Step 10 (Phase 12) — Final testing and release verification

**Dependencies:** Steps 1–9.

**Deliverables**

- `npm run dev:all` script: runs the Vite dev server (no backend). Because the backend is gone, `dev:all` can simply be `vite`; no `concurrently` package is required. Example: `"dev:all": "vite"`.
- `npm run lint` script and ESLint configuration. This requires adding dev dependencies (e.g., `eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`) in an approved step; it cannot be added during Phase 2.
- Updated `README.md` and `SETUP_AND_RUN.md`: local-only architecture, `npm install`, `npm run dev:all`, storage/backup behavior, origin/port warning, no default login, security limitations.
- Optional automated tests with Vitest + jsdom, or a documented manual regression checklist.
- Final acceptance report.

**Verification**

- Full acceptance checklist in §9 passes.
- `npm run build` succeeds.
- `npm run lint` succeeds.
- `npm run dev:all` starts the app on the documented port with no backend.
- Fresh-browser first run, restart persistence, backup/restore, corruption recovery, and all business rules verified.

**Approval gate:** release sign-off.

### Phase dependency summary

```
P3 Storage
  └─ P4 Auth
       └─ P5 Students/Rooms
            └─ P6 Allocation
                 └─ P7 Mess
                      └─ P8 Fees/Payments
                           └─ P9 Reports
                                └─ P10 UI Integration
                                     └─ P11 Backend Cleanup
                                          └─ P12 Release Verification
```

Steps 5 and 6 both depend on students/rooms; Step 6 also depends on mess-fee generation from Step 5. Reports must be last among domain services because it aggregates all collections.

---

## 9. Final Acceptance Criteria

The migration is accepted only when every check below passes on a clean browser profile with **no Spring Boot, MySQL, Maven, or Java running**.

### 9.1 Runtime independence

- [ ] `npm run dev:all` starts the application from the `frontend/` directory with a single command.
- [ ] No backend process is required; the app fully loads and every page works.
- [ ] `backend-spring/` and `database/` can be absent/archived and the app still runs.
- [ ] DevTools Network shows only static assets/JS/CSS/images; no XHR/fetch to `/api` or port 8000.
- [ ] No `axios` import anywhere in active source.
- [ ] `VITE_API_URL` and the Vite `/api` proxy are removed.
- [ ] No `localhost:8000`, `/api/`, "backend", or "server" runtime instructions remain in user-facing errors.
- [ ] Data is stored under the documented `hostel_ms_db` and `hostel_auth` keys.

### 9.2 UI and navigation preservation

- [ ] `/` renders the animated landing page with all six local images, gallery, feature cards, CTAs, and responsive breakpoints.
- [ ] Footer copy reflects the local-only stack (not FastAPI/MySQL).
- [ ] `/login` and `/signup` retain the card layout, badges, validation, error panel, and redirects.
- [ ] Authenticated shell retains the dark sidebar, five links, receptionist name, and logout button.
- [ ] Page headers, forms, fields, defaults, buttons, tables, columns, status colors, and confirmations match Phase 1.
- [ ] Routes `/students`, `/rooms`, `/mess`, `/fees`, `/reports` load directly and survive refresh.
- [ ] Sidebar active state and login intended-route redirect work.
- [ ] No horizontal breakage at the existing supported desktop widths; landing/auth responsive behavior unchanged.
- [ ] Any approved additions (Data & Backup card, recovery banner, first-run hint, optional 404) use existing styles and do not displace core content.

### 9.3 Authentication and protected routes

- [ ] Fresh install has no receptionist; login shows existing "Create an account" path.
- [ ] Signup with valid data creates an active user, stores only a PBKDF2 hash, and auto-logs in.
- [ ] Signup rejects duplicate username and duplicate email with the documented messages.
- [ ] Signup enforces required fields, email format, username 3–50, password 6–100.
- [ ] Wrong username/password produces "Invalid username or password".
- [ ] Inactive account produces "Account is deactivated".
- [ ] Session persists across refresh and browser restart until 24 h expiry.
- [ ] Expired/malformed session redirects to `/login` and clears only `hostel_auth`.
- [ ] Legacy `{ token, receptionist }` session is discarded once with a notice.
- [ ] Logout removes the session and leaves `hostel_ms_db` untouched.
- [ ] Protected routes cannot render without a valid session.
- [ ] No admin/manager/student roles or routes exist.

### 9.4 Business rules and calculations

**Students**

- [ ] Seed shows Rahul Sharma (CS2024001) and Priya Patel (CS2024002), ID order.
- [ ] Create/update/delete work; required roll/name enforced.
- [ ] Duplicate roll rejected on create and update, case-insensitively.
- [ ] Deleting a student removes their allocations, attendance, fees, and payments.
- [ ] Unknown ID returns a clear not-found error.

**Rooms and allocations**

- [ ] Seed rooms A-101 (2), A-102 (2), B-201 (3) are available.
- [ ] Duplicate room number rejected on create, case-insensitively.
- [ ] Capacity defaults to 2; zero/negative/non-integer capacity rejected.
- [ ] Assigning student 1 to A-101 succeeds and leaves A-101 available (capacity 2).
- [ ] Assigning student 2 to A-101 succeeds and sets A-101 occupied.
- [ ] Assigning a third student to A-101 is rejected.
- [ ] Assigning the same student to another room while active is rejected.
- [ ] Assigning to a maintenance/nonexistent room or with a nonexistent student is rejected.
- [ ] Allocation list resolves `room_no` and preserves insertion order.
- [ ] Available rooms exclude full/maintenance rooms.

**Mess**

- [ ] Attendance requires existing student, valid date, and valid meal.
- [ ] Duplicate `(student, date, meal)` is rejected with a friendly message.
- [ ] Attendance list is date-descending and filters correctly by `studentId`.
- [ ] Three present lunches in `2026-09` at ₹50 produce a bill of ₹150.00.
- [ ] Absent meals are not counted.
- [ ] Invalid month (`2026-9`, `abc`) is rejected.
- [ ] Unknown student bill is rejected.
- [ ] Meal rate is deterministic (lowest-ID plan; ₹50 seed) and falls back to ₹50 if no rate exists.
- [ ] Generate creates a pending mess fee for the month.
- [ ] Regenerating with no payments and a changed bill updates the pending fee.
- [ ] Regenerating a paid/partial fee never overwrites its amount; equal amount is idempotent; different amount is refused.
- [ ] No duplicate student/type/month fee is created.

**Fees and payments**

- [ ] Create fee validates existing student, enum type, positive amount, valid due date and month.
- [ ] Fee list is newest-first and filters by `studentId`.
- [ ] Payable list excludes paid and zero-balance fees.
- [ ] Paying less than the amount sets `partial`; paying the remainder sets `paid`.
- [ ] Overpayment is rejected with the balance in the message.
- [ ] Zero, negative, null, NaN, and non-numeric payments are rejected.
- [ ] Receipt matches `RCP-XXXXXXXX` and is unique.
- [ ] Payment list is newest-first; receipt lookup returns the payment.
- [ ] Balance = amount − payments, never negative.
- [ ] Total collected = sum of all payments.

**Reports**

- [ ] Student report count/list matches the store.
- [ ] Occupancy totals match room statuses; `active_allocations` counts only active rows.
- [ ] Payment report counts/amounts match independent recomputation.
- [ ] Recent payments show at most 10, newest first.
- [ ] Empty database returns zeros/empty lists without crashing.

### 9.5 Persistence and data safety

- [ ] Data survives page refresh, tab close/reopen, and full browser restart.
- [ ] No reseed occurs when the database exists, including when all arrays are empty.
- [ ] Seed applies exactly once on a fresh origin.
- [ ] Reloading on any route retains data and session.
- [ ] Quota failure leaves previous data intact and shows an actionable error.
- [ ] Corrupt JSON is quarantined; the app offers recovery and never silently overwrites.
- [ ] Storage-unavailable mode shows a clear blocking screen.
- [ ] Schema version newer than the app is blocked.
- [ ] Schema migration creates a backup before writing.
- [ ] Cross-tab edits are detected and do not silently overwrite.

### 9.6 Backup, export, import

- [ ] Export downloads valid JSON with the documented envelope and all business collections.
- [ ] Export excludes `hostel_auth`.
- [ ] Exported file warns that it contains hashed credentials.
- [ ] Import of a valid export restores all data and relationships.
- [ ] Import of a backup with an older schema migrates then loads.
- [ ] Import of a newer-schema backup is rejected.
- [ ] Invalid JSON, wrong format, missing collections, dangling references, duplicate keys, invalid dates/enums/money, and oversized files are rejected with specific messages.
- [ ] Rejected import performs no write.
- [ ] Accepted import creates an auto-backup and requires confirmation.
- [ ] Import replaces rather than merges, as documented.
- [ ] Reset-to-seed creates an auto-backup, clears session, and reseeds exactly.
- [ ] Auto-backup restore works from the recovery UI.

### 9.7 Quality, build, and lint

- [ ] `npm run build` completes successfully with no errors.
- [ ] The production build serves correctly (SPA history fallback available in the preview host).
- [ ] `npm run lint` is defined and completes with no errors. *(Requires approved ESLint dev dependencies in a later phase.)*
- [ ] No unused imports or references to deleted modules remain.
- [ ] No uncaught promise rejections or console errors during the full regression.
- [ ] All currency uses ₹ and expected `en-IN` formatting where already present.
- [ ] Dates display `YYYY-MM-DD`; months display `YYYY-MM`; no timezone shifts.

### 9.8 Documentation

- [ ] README documents: browser-only architecture, install, `npm run dev:all`, fixed origin/port, seed/first signup, backup/restore, storage clearing risk, and local-security limitations.
- [ ] SETUP_AND_RUN no longer instructs starting Spring Boot/MySQL.
- [ ] Phase 1 report and Phase 2 plan remain available.
- [ ] No claim of production security or multi-user support.

### 9.9 Definition of done for the overall migration

A user can open the app on a fresh browser, sign up as a receptionist, manage students/rooms/allocations, record attendance and generate bills, create fees and payments, view reports, refresh or restart the browser without losing data, export and re-import a backup, and do all of this with the backend and database completely stopped or removed.

---

## 10. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| LocalStorage data loss (user clears site data, privacy mode, browser eviction) | High | High | Document prominently; export/import; auto-backup before destructive operations; no silent failures. |
| Origin/port change makes data appear missing | High | High | Fix `localhost:5173`; document origin scoping; do not change ports casually. |
| XSS exposes credentials/data | Medium | High | React escaping, length limits, no `dangerouslySetInnerHTML`; document that local auth is not production security. |
| Password hashing unavailable outside secure context | Medium | High | Detect `crypto.subtle`; show configuration error; document localhost/HTTPS requirement. |
| Business-rule drift from backend | High | High | Endpoint/class mapping, service tests, concrete acceptance scenarios, manual reconciliation. |
| Capacity correction surprises users | Medium | Medium | Explicit approval gate; documented before/after; seed has no allocations. |
| Paid mess fee regeneration policy too strict | Medium | Medium | Idempotent equal-amount path; clear conflict message; manual fee editing remains out of scope. |
| Importing malformed/malicious JSON corrupts data | Medium | High | Strict validation, no writes on failure, auto-backup, replace-only policy, size limit. |
| Concurrent tabs overwrite each other | Medium | Medium | Revision checks, storage-event warning, reload guidance. |
| Quota exceeded with large attendance history | Low | Medium | Size estimates, export/cleanup guidance, failed write leaves data intact. |
| Schema migrations break old data | Low | High | Backup before migration, pure migrations, validation, downgrade blocking. |
| UI regressions during page rewrites | Medium | Medium | Service DTOs mirror API shapes; swap incrementally; preserve CSS/class names; visual review. |
| Accidental backend deletions or loss of uncommitted config | Medium | High | Cleanup only in approved Step 9; archive before delete; preserve `application.properties` change and git diff review. |
| Committed Eclipse `.metadata` bloats/leaks paths | Medium | Low/Medium | Handle as a separate approved cleanup; do not mix with migration. |
| No automated tests | High | Medium | Add service tests with an in-memory adapter if approved; otherwise run the full manual matrix each phase. |
| Lint/test tooling adds dependencies | Medium | Low | Explicit dependency approval; no installs during Phase 2. |
| Session behavior differs from JWT | Low | Low | Fixed 24 h expiry, same protected-route behavior, legacy session notice. |
| Clock changes affect expiry/billing month | Low | Low | Use local calendar dates for records; session uses epoch ms; document. |
| Duplicate data from import or double clicks | Medium | Medium | Unique checks inside transactions; disable submit while pending; idempotent generation. |
| Users expect multi-device sync | Medium | Medium | Document single-browser scope explicitly. |

---

## 11. Open Decisions Requiring Approval

1. **Room capacity correction (BF-03/BF-05):** approve the changed behavior where rooms accept students up to capacity and only then become `occupied`. Recommended.
2. **Mess-fee regeneration policy (BF-02):** approve refusing to overwrite fees that have any payment. Recommended.
3. **Automated tests:** approve adding Vitest + jsdom (or an equivalent) in Phase 5/Step 3, or rely on manual verification only.
4. **Lint tooling:** approve adding ESLint and React plugins in a later phase so `npm run lint` can exist.
5. **Backend disposition:** archive (`archive/backend-spring`) versus delete in Step 9. Recommend archive first.
6. **Committed `.metadata` cleanup:** leave, ignore going forward, or remove in a separate approved commit.
7. **Existing MySQL data:** confirm that only seed data is required, or define a one-time JSON export/import task before backend removal.
8. **Seed receptionist:** confirm no default account (parity) versus an optional demo account shown on the login page. Default: no account.
9. **Data & Backup placement:** confirm a card at the bottom of Reports versus a sidebar entry/route. Default: Reports card, no route change.
10. **404 route and recovery banner:** confirm these small additions to the preserved UI.
11. **Session policy:** confirm fixed 24 h expiry versus sliding renewal on activity. Default: fixed, matching JWT.
12. **Optional UI improvements:** confirm whether to add an attendance present/absent toggle, display meal plans, or show bed occupancy. Default: omit; they are outside the current UI.
13. **Receipt UI:** confirm whether to expose `getReceipt` in the Fees page. Default: service parity only, no new screen.

---

## 12. Phase 2 Completion

### 12.1 Deliverables

- [x] Target frontend architecture and layer responsibilities defined.
- [x] Versioned Local Storage schema designed for metadata, users, students, rooms, allocations, attendance, meal plans, fees, payments, and sessions.
- [x] IDs, relationships, foreign-key validation, required fields, uniqueness, defaults, seed data, and integrity rules documented.
- [x] Every existing controller, service, repository, entity, enum, DTO, and API endpoint mapped to a frontend replacement.
- [x] All existing business behavior documented for migration.
- [x] Bug-fix strategy documented with existing vs. corrected behavior.
- [x] Local authentication design documented (PBKDF2, session, protected routes, messages, legacy session handling).
- [x] Seed behavior, schema versioning, backup/restore, import validation, corruption/quota/unavailability recovery, and data-loss prevention specified.
- [x] Ten implementation steps with dependencies, deliverables, verification, and approval gates defined.
- [x] Final acceptance criteria, risks, and open decisions recorded.

### 12.2 Restrictions observed

- No application source code modified.
- No packages installed or removed.
- No backend files removed.
- No MySQL or database files modified.
- No existing git state changed; the pre-existing `application.properties` modification is preserved.
- No commit or push performed.
- The only new file is `PHASE-2-MIGRATION-PLAN.md`.

### 12.3 Next step

**Stop here.** Phase 3 (Implementation Step 1 — Storage foundation and schema) begins only after explicit approval of this plan and the open decisions in §11.

<!-- END OF PLAN -->


