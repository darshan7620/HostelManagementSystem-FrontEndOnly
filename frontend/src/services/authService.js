/**
 * Local receptionist authentication.
 *
 * Signup validates the same fields/messages as the previous Spring service,
 * hashes the password with PBKDF2-SHA-256 before opening the synchronous write
 * transaction, stores the receptionist in `hostel_ms_db`, and creates a local
 * 24-hour session in `hostel_auth`.
 *
 * No network, JWT or backend calls are involved.
 */

import { LIMITS } from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { hashPassword, verifyPassword } from '../domain/password.js';
import { isEmail } from '../domain/validators.js';
import {
  createReceptionistRepository,
  toReceptionistProfile,
} from '../repositories/receptionistRepository.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  clearNotice as clearStoredNotice,
  clearSession,
  createSession,
  loadSession,
  readNotice as readStoredNotice,
  readSession,
  SESSION_EXPIRED_MESSAGE,
  updateSessionProfile,
} from './sessionService.js';

/** Database metadata expects ISO timestamps, while sessions use epoch ms. */
function databaseOptions(options = {}) {
  if (typeof options.now === 'number') {
    return { ...options, now: new Date(options.now).toISOString() };
  }
  return options;
}

function ensureDatabase(options = {}) {
  return bootstrapDatabase(databaseOptions(options)).database;
}

function pick(payload, ...keys) {
  if (!payload || typeof payload !== 'object') {
    return undefined;
  }
  for (const key of keys) {
    if (payload[key] !== undefined) {
      return payload[key];
    }
  }
  return undefined;
}

function trimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validationError(message) {
  return new AppError(ERROR_CODES.VALIDATION_ERROR, message);
}

function conflictError(message) {
  return new AppError(ERROR_CODES.CONFLICT, message);
}

function invalidCredentialsError() {
  return new AppError(ERROR_CODES.AUTH_INVALID, 'Invalid username or password');
}

/**
 * Accepts both the existing snake_case form payload and camelCase aliases.
 */
export function normalizeSignupPayload(payload = {}) {
  const fullName = trimmedString(pick(payload, 'full_name', 'fullName'));
  const email = trimmedString(pick(payload, 'email')).toLowerCase();
  const username = trimmedString(pick(payload, 'username'));
  const rawPassword = pick(payload, 'password');
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  const rawPhone = pick(payload, 'phone');
  const phone = trimmedString(rawPhone) || null;

  if (!fullName) {
    throw validationError('Full name is required');
  }
  if (fullName.length > LIMITS.receptionistFullName) {
    throw validationError(`Full name must be at most ${LIMITS.receptionistFullName} characters`);
  }

  if (!email) {
    throw validationError('Email is required');
  }
  if (email.length > LIMITS.receptionistEmail) {
    throw validationError(`Email must be at most ${LIMITS.receptionistEmail} characters`);
  }
  if (!isEmail(email)) {
    throw validationError('Invalid email format');
  }

  if (!username) {
    throw validationError('Username is required');
  }
  if (
    username.length < LIMITS.receptionistUsernameMin
    || username.length > LIMITS.receptionistUsername
  ) {
    throw validationError(
      `Username must be ${LIMITS.receptionistUsernameMin}-${LIMITS.receptionistUsername} characters`,
    );
  }

  if (!password) {
    throw validationError('Password is required');
  }
  if (password.length < LIMITS.receptionistPasswordMin) {
    throw validationError(
      `Password must be at least ${LIMITS.receptionistPasswordMin} characters`,
    );
  }
  if (password.length > LIMITS.receptionistPasswordMax) {
    throw validationError(
      `Password must be at most ${LIMITS.receptionistPasswordMax} characters`,
    );
  }

  if (phone && phone.length > LIMITS.phone) {
    throw validationError(`Phone must be at most ${LIMITS.phone} characters`);
  }

  return { fullName, email, username, password, phone };
}

function assertUniqueReceptionist(repository, values) {
  if (repository.existsByUsername(values.username)) {
    throw conflictError('Username already taken — try a different username');
  }
  if (repository.existsByEmail(values.email)) {
    throw conflictError('Email already registered — use another email or sign in');
  }
}

/**
 * Creates an active receptionist, then signs that user in.
 * Returns `{ receptionist, session }`.
 */
export async function signup(payload = {}, options = {}) {
  const values = normalizeSignupPayload(payload);

  // Reject obvious duplicates before paying the PBKDF2 cost; the transaction
  // re-checks atomically in case another tab wrote in between.
  const current = ensureDatabase(options);
  assertUniqueReceptionist(createReceptionistRepository(current), values);

  const passwordHash = await hashPassword(values.password);

  const inserted = transaction((draft, context) => {
    const repository = createReceptionistRepository(draft);
    assertUniqueReceptionist(repository, values);
    return repository.insert({
      fullName: values.fullName,
      email: values.email,
      username: values.username,
      passwordHash,
      phone: values.phone,
      active: true,
      createdAt: context.now,
      updatedAt: context.now,
    });
  }, databaseOptions(options));

  const profile = toReceptionistProfile(inserted);
  const session = createSession(profile, options);
  return { receptionist: profile, session };
}

/**
 * Verifies credentials against the local database and replaces any previous
 * session. Returns `{ receptionist, session }`.
 */
export async function login(credentials = {}, options = {}) {
  const username = trimmedString(credentials?.username);
  const password = typeof credentials?.password === 'string' ? credentials.password : '';

  if (!username || !password) {
    throw invalidCredentialsError();
  }

  const database = ensureDatabase(options);
  const repository = createReceptionistRepository(database);
  const record = repository.findByUsername(username);

  if (!record) {
    throw invalidCredentialsError();
  }

  const passwordMatches = await verifyPassword(password, record.passwordHash);
  if (!passwordMatches) {
    throw invalidCredentialsError();
  }

  if (record.active !== true) {
    throw new AppError(ERROR_CODES.AUTH_INACTIVE, 'Account is deactivated');
  }

  const profile = toReceptionistProfile(record);
  const session = createSession(profile, options);
  return { receptionist: profile, session };
}

function resolveSession(session, options = {}) {
  const database = ensureDatabase(options);
  const repository = createReceptionistRepository(database);
  const record = repository.findById(session.receptionistId);

  if (!record) {
    clearSession(options);
    throw new AppError(ERROR_CODES.SESSION_EXPIRED, SESSION_EXPIRED_MESSAGE);
  }
  if (record.active !== true) {
    clearSession(options);
    throw new AppError(ERROR_CODES.AUTH_INACTIVE, 'Account is deactivated');
  }

  const profile = toReceptionistProfile(record);
  const refreshedSession = updateSessionProfile(session, profile, options);
  return { profile, session: refreshedSession };
}

/**
 * Current-user retrieval for `/auth/me` parity. Throws `SESSION_EXPIRED` for
 * missing/expired sessions and `AUTH_INACTIVE` for deactivated accounts.
 */
export function getCurrentReceptionist(options = {}) {
  const session = readSession(options);
  return resolveSession(session, options).profile;
}

/**
 * Boot-time restoration used by `AuthProvider`. Never treats a legacy JWT as
 * a valid session and never throws for expired/invalid sessions.
 */
export function restoreSession(options = {}) {
  const loaded = loadSession(options);
  const notice = loaded.notice || readStoredNotice(options);

  if (!loaded.session) {
    return { receptionist: null, session: null, notice };
  }

  try {
    const resolved = resolveSession(loaded.session, options);
    return {
      receptionist: resolved.profile,
      session: resolved.session,
      notice,
    };
  } catch (error) {
    if (
      error?.code === ERROR_CODES.SESSION_EXPIRED
      || error?.code === ERROR_CODES.AUTH_INACTIVE
      || error?.code === ERROR_CODES.NOT_FOUND
    ) {
      clearSession(options);
      return {
        receptionist: null,
        session: null,
        notice: readStoredNotice(options),
      };
    }
    throw error;
  }
}

/** Removes only `hostel_auth`; business data is untouched. */
export function logout(options = {}) {
  clearSession(options);
}

export function readNotice(options = {}) {
  return readStoredNotice(options);
}

export function clearNotice(options = {}) {
  clearStoredNotice(options);
}
