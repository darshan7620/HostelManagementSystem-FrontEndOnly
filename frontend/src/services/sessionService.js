/**
 * Local session management.
 *
 * A session is a small envelope under `hostel_auth` containing a random ID,
 * the receptionist's non-sensitive profile snapshot, and a fixed 24-hour
 * expiry. Legacy JWT sessions from the Spring backend are detected, removed
 * and replaced with a one-time notice; they are never trusted.
 */

import { SESSION_TTL_MS } from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { randomBase64Url } from '../domain/random.js';
import { isPlainObject, isPositiveInteger } from '../domain/validators.js';
import { STORAGE_KEYS } from '../storage/keys.js';
import { localStorageAdapter } from '../storage/localStorageAdapter.js';

export const SESSION_VERSION = 1;
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';
export const LEGACY_SESSION_MESSAGE =
  'Your previous server session is no longer valid. Please sign in again.';

const NOTICE_TYPE = 'session-expired';

function resolveAdapter(options = {}) {
  return options.adapter || localStorageAdapter;
}

/** Accepts epoch milliseconds, an ISO timestamp, or nothing (current time). */
export function resolveNowMs(options = {}) {
  const value = options.now ?? Date.now();
  if (typeof value === 'number') {
    return value;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? Date.now() : parsed;
}

function isValidProfile(profile) {
  return (
    isPlainObject(profile)
    && isPositiveInteger(profile.id)
    && typeof profile.full_name === 'string'
    && profile.full_name.length > 0
    && typeof profile.email === 'string'
    && typeof profile.username === 'string'
    && profile.username.length > 0
    && (profile.phone === null || profile.phone === undefined || typeof profile.phone === 'string')
  );
}

/** Structural validation for a stored session envelope. */
export function isValidSession(value) {
  return (
    isPlainObject(value)
    && value.version === SESSION_VERSION
    && typeof value.sessionId === 'string'
    && value.sessionId.length > 0
    && isPositiveInteger(value.receptionistId)
    && isValidProfile(value.receptionist)
    && value.receptionist.id === value.receptionistId
    && Number.isInteger(value.issuedAt)
    && Number.isInteger(value.expiresAt)
    && value.expiresAt > value.issuedAt
  );
}

/** Legacy Spring session: JWT token plus profile, no local session version. */
export function isLegacyJwtSession(value) {
  return (
    isPlainObject(value)
    && typeof value.token === 'string'
    && value.token.length > 0
    && value.version === undefined
    && value.expiresAt === undefined
  );
}

export function setNotice(message, options = {}) {
  if (typeof message !== 'string' || message === '') {
    return null;
  }
  const adapter = resolveAdapter(options);
  const payload = {
    type: NOTICE_TYPE,
    message,
    createdAt: new Date(resolveNowMs(options)).toISOString(),
  };
  try {
    adapter.setItem(STORAGE_KEYS.NOTICE, JSON.stringify(payload));
    return message;
  } catch {
    return null;
  }
}

/** Reads the pending notice without deleting it. */
export function readNotice(options = {}) {
  const adapter = resolveAdapter(options);
  let raw;
  try {
    raw = adapter.getItem(STORAGE_KEYS.NOTICE);
  } catch {
    return null;
  }
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.message === 'string' && parsed.message ? parsed.message : null;
  } catch {
    try {
      adapter.removeItem(STORAGE_KEYS.NOTICE);
    } catch {
      /* best effort */
    }
    return null;
  }
}

/** Best-effort notice removal; dismissing must never throw in the UI. */
export function clearNotice(options = {}) {
  try {
    resolveAdapter(options).removeItem(STORAGE_KEYS.NOTICE);
  } catch {
    /* best effort */
  }
}

/**
 * Reads the stored session and validates shape and expiry. Mutates storage
 * only to remove values that cannot be trusted. Returns the notice that should
 * be shown once (legacy session or expired session).
 */
export function loadSession(options = {}) {
  const adapter = resolveAdapter(options);
  const now = resolveNowMs(options);
  const raw = adapter.getItem(STORAGE_KEYS.AUTH);

  if (raw === null || raw === undefined || raw === '') {
    return { session: null, notice: null };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    adapter.removeItem(STORAGE_KEYS.AUTH);
    return { session: null, notice: null };
  }

  if (isLegacyJwtSession(parsed)) {
    adapter.removeItem(STORAGE_KEYS.AUTH);
    const notice = setNotice(LEGACY_SESSION_MESSAGE, { ...options, adapter });
    return { session: null, notice };
  }

  if (!isValidSession(parsed)) {
    adapter.removeItem(STORAGE_KEYS.AUTH);
    return { session: null, notice: null };
  }

  if (parsed.expiresAt <= now) {
    adapter.removeItem(STORAGE_KEYS.AUTH);
    const notice = setNotice(SESSION_EXPIRED_MESSAGE, { ...options, adapter });
    return { session: null, notice };
  }

  return { session: parsed, notice: null };
}

/**
 * Returns a valid session or throws `SESSION_EXPIRED`. Expired, malformed and
 * legacy values are removed from storage before the error is raised.
 */
export function readSession(options = {}) {
  const { session, notice } = loadSession(options);
  if (!session) {
    throw new AppError(ERROR_CODES.SESSION_EXPIRED, notice || SESSION_EXPIRED_MESSAGE);
  }
  return session;
}

/** Creates and persists a new 24-hour session for a profile. */
export function createSession(profile, options = {}) {
  if (
    !isPlainObject(profile)
    || !isPositiveInteger(profile.id)
    || typeof profile.username !== 'string'
    || profile.username.length === 0
  ) {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'A valid receptionist profile is required.');
  }

  const adapter = resolveAdapter(options);
  const issuedAt = resolveNowMs(options);
  const session = {
    version: SESSION_VERSION,
    sessionId: randomBase64Url(32),
    receptionistId: profile.id,
    receptionist: {
      id: profile.id,
      full_name: profile.full_name || '',
      email: profile.email || '',
      username: profile.username,
      phone: profile.phone ?? null,
    },
    issuedAt,
    expiresAt: issuedAt + SESSION_TTL_MS,
  };

  adapter.setItem(STORAGE_KEYS.AUTH, JSON.stringify(session));
  return session;
}

export function clearSession(options = {}) {
  try {
    resolveAdapter(options).removeItem(STORAGE_KEYS.AUTH);
  } catch {
    /* best effort: the UI still signs out locally */
  }
}

/**
 * Refreshes the profile snapshot in an existing session. The expiry is never
 * extended, preserving the fixed 24-hour lifetime.
 */
export function updateSessionProfile(session, profile, options = {}) {
  if (!isValidSession(session) || !isValidProfile(profile)) {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'A valid session and profile are required.');
  }
  const next = {
    ...session,
    receptionistId: profile.id,
    receptionist: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      username: profile.username,
      phone: profile.phone ?? null,
    },
  };
  if (JSON.stringify(next.receptionist) !== JSON.stringify(session.receptionist)) {
    resolveAdapter(options).setItem(STORAGE_KEYS.AUTH, JSON.stringify(next));
  }
  return next;
}
