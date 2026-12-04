# Phase 4 — Local Authentication Completion Report

**Status:** Complete, awaiting Phase 5 approval  
**Scope:** Replace Spring Security/JWT authentication with browser-local receptionist authentication while preserving the existing signup/login UI and protected-route behaviour.  
**Date:** 2026-12-04

---

## 1. Outcome

Authentication is now entirely local:

- Signup creates an active receptionist in the Phase 3 `receptionists` collection.
- Passwords are hashed with PBKDF2-SHA-256 using Web Crypto and unique 16-byte salts.
- Login, current-user retrieval, logout and session persistence work without Axios/HTTP.
- Sessions are stored in `hostel_auth` with a fixed 24-hour expiry.
- Legacy JWT sessions are removed and replaced with a one-time notice.
- No default receptionist, extra roles, or auth UI redesign was introduced.

No backend/database files were changed, no dependencies were added, and no commit/push was made.

---

## 2. Changed files

### Created

| File | Purpose |
|---|---|
| `frontend/src/domain/encoding.js` | Base64/base64url byte helpers. |
| `frontend/src/domain/random.js` | Web Crypto guard, random bytes and session IDs. |
| `frontend/src/domain/password.js` | PBKDF2-SHA-256 hash/verify with per-hash salt and iteration count. |
| `frontend/src/repositories/receptionistRepository.js` | Case-insensitive username/email lookup and safe profile mapper. |
| `frontend/src/services/sessionService.js` | Session envelope create/read/validate/clear, expiry, notice storage. |
| `frontend/src/services/authService.js` | Signup, login, current user, restore, logout and validation. |
| `frontend/src/services/index.js` | Service barrel export. |
| `PHASE-4-COMPLETION-REPORT.md` | This report. |

### Modified

| File | Change |
|---|---|
| `frontend/src/domain/errors.js` | Added `CRYPTO_UNAVAILABLE` for insecure-context hashing failures. |
| `frontend/src/repositories/index.js` | Exported the receptionist repository helpers. |
| `frontend/src/context/AuthContext.jsx` | Replaced Axios auth calls with local services; added boot restoration, notice and session state. |
| `frontend/src/pages/Auth/LoginPage.jsx` | Added a conditional one-time notice line only; form/markup/CSS otherwise unchanged. |
| `frontend/src/utils/apiError.js` | Returns local `AppError`/field messages instead of generic fallback text. |
| `frontend/src/api/client.js` | 401 handling only clears a legacy JWT envelope; local sessions are not destroyed by un-migrated business endpoints. |

### Deliberately unchanged

- `frontend/src/pages/Auth/SignupPage.jsx`
- `frontend/src/components/ProtectedRoute.jsx`
- `frontend/src/App.jsx`, `main.jsx`, routes and `Auth.css`
- All backend, Spring Security, JWT, repository and `database/` files
- Existing Local Storage database shape and Phase 3 storage modules
- `backend-spring/src/main/resources/application.properties` remains the pre-existing modified file (`hostelManagement`, `root`/`root`).

---

## 3. Implementation details

### 3.1 Password hashing

`domain/password.js` uses browser-native Web Crypto:

| Parameter | Value |
|---|---|
| Algorithm | PBKDF2 |
| Hash | SHA-256 |
| Iterations | 210,000 |
| Salt | 16 random bytes per password |
| Derived key | 32 bytes |
| Stored format | `pbkdf2-sha256$210000$<saltB64>$<hashB64>` |

- Plaintext passwords are never persisted.
- Identical passwords produce different hashes because every account has a unique salt.
- Iterations are read from each stored hash, allowing future increases.
- If `crypto.subtle` is unavailable (insecure context), a `CRYPTO_UNAVAILABLE` error is raised before any account write; no plaintext fallback exists.
- Profile and session mappers explicitly exclude `passwordHash`.

### 3.2 Receptionist accounts

- Accounts live in `hostel_ms_db.receptionists` using the Phase 3 schema (`fullName`, `email`, `username`, `passwordHash`, `phone`, `active`, timestamps).
- Username and email uniqueness are case-insensitive, matching the previous MySQL behaviour.
- Email is trimmed/lowercased; username/full name/phone are trimmed; blank phone becomes `null`.
- Duplicate checks run before hashing for fast feedback and again inside the atomic transaction.
- No receptionist is seeded; first-run signup is still required.

### 3.3 Session management

Stored under `hostel_auth`:

```js
{
  version: 1,
  sessionId: "<32 random bytes, base64url>",
  receptionistId: 1,
  receptionist: { id, full_name, email, username, phone },
  issuedAt: 1760000000000,
  expiresAt: 1760086400000
}
```

- Fixed 24-hour lifetime (`SESSION_TTL_MS`); current-user reads never extend expiry.
- Sessions persist across refresh/browser restart through Local Storage.
- Missing, malformed, structurally invalid, deactivated-user and expired sessions are cleared.
- Logout removes only `hostel_auth`; business data is untouched.
- Session IDs are random and are not used as passwords.

### 3.4 Signup

1. Accepts the existing `full_name` payload and camelCase aliases.
2. Validates required fields, email format, lengths and phone using the existing user-facing messages.
3. Rejects duplicate username/email before hashing and re-checks inside the transaction.
4. Hashes the password before opening the synchronous write transaction.
5. Inserts an active receptionist with timestamps.
6. Creates and persists a new session, then returns `{ receptionist, session }` for auto-login.

### 3.5 Login, current user and logout

- Login trims the username, looks up case-insensitively, and returns the generic `"Invalid username or password"` for unknown users or bad passwords.
- Inactive accounts return `"Account is deactivated"`.
- Successful login replaces any previous session.
- `getCurrentReceptionist()` re-reads the receptionist from the database, rejects deleted/inactive users, refreshes the session profile snapshot, and never returns the hash.
- `AuthContext` restores the session on mount and exposes the existing `receptionist`, `isAuthenticated`, `loading`, `login`, `signup` and `logout` API. `token` remains `null` for compatibility.
- `ProtectedRoute` still redirects unauthenticated users to `/login` with the intended path in `state.from`.

### 3.6 Legacy JWT handling

- A stored `{ token, receptionist }` envelope with no session `version`/`expiresAt` is treated as legacy.
- It is removed from `hostel_auth`, never accepted as a local session, and produces:
  `"Your previous server session is no longer valid. Please sign in again."`
- The notice is stored in `hostel_ms_notice`, shown once on the login page, then cleared.
- Business data and unrelated Local Storage keys are left untouched.

### 3.7 Error handling and UI compatibility

- `getApiError` now recognises local `AppError` instances and field-specific messages, so existing inline auth error panels display the same wording.
- The login page shows the one-time legacy/expiry notice using the existing `.auth-error` style; no CSS or layout redesign.
- `api/client.js` still contains legacy business/auth Axios helpers for later phases, but the 401 interceptor no longer clears a valid local session.

---

## 4. Verification

### 4.1 Phase 4 auth harness

Temporary Node ESM harness at `C:\Users\Asus\AppData\Local\Temp\opencode\phase4-auth-check.mjs`, using a mock `window.localStorage` and Node's Web Crypto equivalent.

**Result: 96 passed, 0 failed.**

Covered:

- Fresh database contains no receptionist; Phase 3 seed (2 students, 3 rooms, 2 meal plans) remains intact.
- Signup stores exactly one active receptionist, advances the sequence, normalises fields and returns a hash-free profile.
- Stored hash has the documented format/iterations/16-byte salt/32-byte key; same password yields different hashes and salts.
- Session envelope is versioned, points at the correct receptionist, has a fixed 24-hour TTL, uses a random ID and excludes the hash.
- Session survives a simulated refresh; current-user retrieval refreshes the profile without extending expiry.
- Logout clears only `hostel_auth`, leaves the database byte-identical and signs the user out.
- Login works with a case-insensitive trimmed username and replaces the previous session.
- Incorrect password and unknown username both return `AUTH_INVALID` with the generic message.
- Inactive account login/current-user checks return `AUTH_INACTIVE` and clear the session.
- Duplicate username and email are rejected case-insensitively with the existing em-dash messages.
- Expired sessions are rejected/cleared and produce a one-time notice.
- Malformed JSON and invalid session shapes are rejected and removed.
- Legacy JWT sessions are never accepted, are removed, produce the planned notice, and leave business data intact.
- Signup validation messages match the existing wording; camelCase aliases and normalisation work.
- Plaintext passwords and password hashes never appear in any session value; only the encoded hash is stored in the database.
- Auth boot surfaces `STORAGE_UNAVAILABLE`; logout/notice dismissal remain safe when storage is unavailable.
- `getApiError` returns local auth messages and field-specific validation messages.

### 4.2 Phase 3 regression harness

Re-ran `phase3-storage-check.mjs`.

**Result: 65 passed, 0 failed.** Storage bootstrap, seed/no-reseed, CRUD/IDs, validation, quarantine, quota/unavailable handling, version blocking, backup/restore and health checks remain intact.

### 4.3 Production build

`npm run build` in `frontend`:

```text
vite v6.4.2 building for production...
✓ 125 modules transformed.
✓ built in 1.44s
```

### 4.4 Scope and repository checks

- No auth UI redesign; only a conditional notice paragraph on the login page.
- `SignupPage`, `ProtectedRoute`, routes, styles, backend and `database/` files were not modified.
- No default receptionist, admin/manager/student roles, or password reset/account administration added.
- No new dependencies; the verification harness lives outside the repository.
- `application.properties` remains modified with `hostelManagement` and `root`/`root`.
- No commit or push was made.

---

## 5. Remaining issues and notes

1. **`PHASE-3-COMPLETION-REPORT.md` is absent from the repository.** The Phase 4 instructions reference it, but only `PHASE-1-INSPECTION-REPORT.md` and `PHASE-2-MIGRATION-PLAN.md` exist. Phase 3 state was verified directly from source and its 65-check harness still passes.
2. **Business modules are still backend-backed.** Students, rooms, mess, fees and reports continue to call the Spring API until Phases 5–9. After a local login, those pages may show 401/connection errors because no JWT is sent. The important part for this phase is that these 401s no longer clear the local session or force a login redirect loop.
3. **Legacy Axios auth helpers remain in `frontend/src/api/client.js`.** They are unused after this phase and can be removed during the final backend/API cleanup.
4. **Expiry is enforced on boot and on current-user retrieval, not by a background timer.** A tab left open beyond 24 hours will remain visually signed in until the next auth check or reload. The plan’s fixed-expiry requirement is met for all session reads.
5. **Local authentication is not production security.** Anyone with origin/browser access can read the database and hashes; clearing site data deletes accounts and business data. No brute-force lockout, password reset, server-side revocation, or audit log exists, per the Phase 2 plan.
6. **Storage recovery UI remains deferred.** Auth boot surfaces storage errors through the login notice; the full recovery screen/backup panel is still a later-phase item.

---

## 6. Approval gate

Phase 4 is complete and verified. Stopping here as requested; Phase 5 (student/room repositories and services) has not been started.
