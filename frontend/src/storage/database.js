/**
 * Local database core.
 *
 * Responsibilities:
 *  - safe, idempotent bootstrap (seed once, never reseed existing data)
 *  - read/write/transaction helpers with revision checks
 *  - structural validation before every write
 *  - quarantine of unreadable data instead of destructive overwrite
 *  - subscription to cross-tab storage events
 *
 * No React or DOM-rendering code lives here.
 */

import { cloneData } from '../domain/clone.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { createRepository } from '../repositories/baseRepository.js';
import { createAutoBackup } from './backup.js';
import { STORAGE_KEYS } from './keys.js';
import { localStorageAdapter } from './localStorageAdapter.js';
import { migrateDatabase } from './migrations.js';
import {
  assertDatabaseShape,
  createSeedDatabase,
  repairSequences,
  validateDatabaseShape,
} from './schema.js';
import { SCHEMA_VERSION } from '../domain/constants.js';

function resolveAdapter(options = {}) {
  return options.adapter || localStorageAdapter;
}

function resolveNow(options = {}) {
  return options.now || new Date().toISOString();
}

/**
 * Parses and validates a raw database string. Never writes or deletes data;
 * quarantining is opt-in so repeated reads do not create duplicate copies.
 */
export function parseDatabase(raw, options = {}) {
  const { adapter, quarantineOnError = false, reason } = options;

  if (raw === null || raw === undefined || raw === '') {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'No saved data was found. Initialize the application first.',
    );
  }

  let database;
  try {
    database = JSON.parse(raw);
  } catch (error) {
    if (quarantineOnError && adapter && typeof raw === 'string') {
      quarantineRawValue(raw, reason || 'Invalid JSON', adapter);
    }
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'Saved data could not be read. Use recovery options before continuing.',
      { cause: error },
    );
  }

  try {
    assertDatabaseShape(database);
  } catch (error) {
    if (quarantineOnError && adapter && typeof raw === 'string') {
      quarantineRawValue(raw, reason || error.message, adapter);
    }
    throw error;
  }

  repairSequences(database);
  return database;
}

/** Reads the current database, throwing `STORAGE_CORRUPT` when unusable. */
export function readDatabase(options = {}) {
  const adapter = resolveAdapter(options);
  return parseDatabase(adapter.getItem(STORAGE_KEYS.DB), {
    adapter,
    quarantineOnError: options.quarantineOnError === true,
    reason: options.reason,
  });
}

/**
 * Full replacement write used by bootstrap, migrations, imports and restores.
 * Normal edits should use `transaction` so concurrent tabs are detected.
 */
export function writeDatabase(database, options = {}) {
  const adapter = resolveAdapter(options);
  const now = resolveNow(options);
  const next = cloneData(database);

  let revision = 0;
  const currentRaw = adapter.getItem(STORAGE_KEYS.DB);
  if (currentRaw) {
    try {
      revision = JSON.parse(currentRaw)?.revision ?? 0;
    } catch (error) {
      throw new AppError(
        ERROR_CODES.STORAGE_CORRUPT,
        'Existing saved data could not be read. No changes were written.',
        { cause: error },
      );
    }
  }

  next.revision = (Number.isInteger(revision) ? revision : 0) + 1;
  next.meta = { ...(next.meta || {}), updatedAt: now };
  repairSequences(next);
  assertDatabaseShape(next);
  adapter.setItem(STORAGE_KEYS.DB, JSON.stringify(next));
  return next;
}

/**
 * Runs a synchronous mutation against a cloned draft and commits it atomically.
 * If the callback throws, or storage rejects the write, the stored database is
 * left unchanged.
 */
export function transaction(mutator, options = {}) {
  if (typeof mutator !== 'function') {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'A transaction callback is required.');
  }

  const adapter = resolveAdapter(options);
  const now = resolveNow(options);
  const raw = adapter.getItem(STORAGE_KEYS.DB);
  const before = parseDatabase(raw, { adapter });
  const draft = cloneData(before);

  const context = {
    now,
    adapter,
    nextId(collectionName) {
      return nextSequenceValue(draft, collectionName);
    },
    repository(collectionName) {
      return createRepository(draft, collectionName);
    },
  };

  const result = mutator(draft, context);
  if (result && typeof result.then === 'function') {
    throw new AppError(
      ERROR_CODES.INTERNAL_ERROR,
      'Transaction callbacks must be synchronous.',
    );
  }

  // Best-effort cross-tab guard: detect a write that happened after our read.
  const latestRaw = adapter.getItem(STORAGE_KEYS.DB);
  if (latestRaw !== raw) {
    let latestRevision;
    try {
      latestRevision = JSON.parse(latestRaw)?.revision;
    } catch {
      latestRevision = undefined;
    }
    if (latestRevision !== before.revision) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'Data was changed in another tab. Reload and try again.',
      );
    }
  }

  draft.revision = (Number.isInteger(before.revision) ? before.revision : 0) + 1;
  draft.meta = { ...(draft.meta || {}), updatedAt: now };
  repairSequences(draft);
  assertDatabaseShape(draft);
  adapter.setItem(STORAGE_KEYS.DB, JSON.stringify(draft));
  return result;
}

/** Computes the next ID without reserving it. */
export function nextSequenceValue(draft, collectionName) {
  const rows = draft ? draft[collectionName] : null;
  if (!Array.isArray(rows)) {
    throw new AppError(
      ERROR_CODES.INTERNAL_ERROR,
      `Unknown collection: ${collectionName}`,
    );
  }
  const sequence = Number.isInteger(draft.sequences?.[collectionName])
    ? draft.sequences[collectionName]
    : 0;
  const highest = rows.reduce(
    (max, row) => (Number.isInteger(row?.id) && row.id > max ? row.id : max),
    0,
  );
  return Math.max(sequence, highest) + 1;
}

/**
 * Safely initializes the local database:
 *  - seeds only when the key is absent
 *  - migrates older schemas after writing an automatic backup
 *  - blocks newer schemas instead of guessing
 *  - quarantines unreadable/invalid values without deleting them
 *  - never reseeds a valid database, even if all collections are empty
 */
export function bootstrapDatabase(options = {}) {
  const adapter = resolveAdapter(options);
  const now = resolveNow(options);
  adapter.probe();

  const status = {
    initialized: false,
    seeded: false,
    migrated: false,
    repairedSequences: false,
    quarantinedKey: null,
  };

  const raw = adapter.getItem(STORAGE_KEYS.DB);

  if (raw === null || raw === undefined || raw === '') {
    const seed = createSeedDatabase(now);
    assertDatabaseShape(seed);
    adapter.setItem(STORAGE_KEYS.DB, JSON.stringify(seed));
    status.initialized = true;
    status.seeded = true;
    return { database: seed, status };
  }

  let database;
  try {
    database = JSON.parse(raw);
  } catch (error) {
    status.quarantinedKey = quarantineRawValue(raw, 'Invalid JSON', adapter, now);
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'Saved data could not be read. Use recovery options before continuing.',
      { cause: error, fields: { quarantinedKey: status.quarantinedKey } },
    );
  }

  if (!database || typeof database !== 'object' || !Number.isInteger(database.schemaVersion)) {
    status.quarantinedKey = quarantineRawValue(
      raw,
      'Missing or invalid schema version',
      adapter,
      now,
    );
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'Saved data has an invalid schema version.',
      { fields: { quarantinedKey: status.quarantinedKey } },
    );
  }

  if (database.schemaVersion > SCHEMA_VERSION) {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'This data was created by a newer version of the app. Update the app before opening it.',
    );
  }

  if (database.schemaVersion < SCHEMA_VERSION) {
    // A successful backup is a prerequisite for changing the schema.
    createAutoBackup(database, { adapter, now });
    database = migrateDatabase(database, SCHEMA_VERSION);
    database.meta = { ...(database.meta || {}), lastMigrationAt: now };
    status.migrated = true;
  }

  const issues = validateDatabaseShape(database);
  if (issues.length > 0) {
    const summary = issues
      .slice(0, 3)
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join('; ');
    status.quarantinedKey = quarantineRawValue(raw, summary, adapter, now);
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      `Saved data is invalid (${summary})`,
      { fields: { issues, quarantinedKey: status.quarantinedKey } },
    );
  }

  status.repairedSequences = repairSequences(database);
  status.initialized = true;

  if (status.migrated) {
    database.revision = (Number.isInteger(database.revision) ? database.revision : 0) + 1;
    database.meta = { ...(database.meta || {}), updatedAt: now };
    assertDatabaseShape(database);
    adapter.setItem(STORAGE_KEYS.DB, JSON.stringify(database));
  }

  return { database, status };
}

/**
 * Copies a raw value that failed validation into a uniquely named quarantine
 * key. Returns the quarantine key, or null when storage cannot accept it.
 * The original value is deliberately left untouched.
 */
export function quarantineRawValue(
  raw,
  _reason,
  adapter = localStorageAdapter,
  _now = new Date().toISOString(),
) {
  if (typeof raw !== 'string' || raw === '') {
    return null;
  }

  const base = `${STORAGE_KEYS.CORRUPT_PREFIX}${Date.now()}`;
  let key = base;
  let suffix = 1;

  for (;;) {
    let existing;
    try {
      existing = adapter.getItem(key);
    } catch {
      return null;
    }
    if (existing === null || existing === undefined) {
      break;
    }
    key = `${base}-${suffix}`;
    suffix += 1;
    if (suffix > 1000) {
      return null;
    }
  }

  try {
    adapter.setItem(key, raw);
    return key;
  } catch {
    return null;
  }
}

/**
 * Non-throwing health snapshot for recovery screens and diagnostics.
 * `available` reports storage access; `initialized`/`valid` report content.
 */
export function getStorageHealth(options = {}) {
  const adapter = resolveAdapter(options);
  const health = {
    available: false,
    initialized: false,
    valid: false,
    schemaVersion: null,
    revision: null,
    seedVersion: null,
    issues: [],
    error: null,
  };

  try {
    adapter.probe();
    health.available = true;
  } catch (error) {
    health.error = error?.code || ERROR_CODES.STORAGE_UNAVAILABLE;
    return health;
  }

  let raw;
  try {
    raw = adapter.getItem(STORAGE_KEYS.DB);
  } catch (error) {
    health.error = error?.code || ERROR_CODES.STORAGE_UNAVAILABLE;
    return health;
  }

  if (raw === null || raw === undefined || raw === '') {
    return health;
  }

  health.initialized = true;

  try {
    const database = JSON.parse(raw);
    health.schemaVersion = Number.isInteger(database?.schemaVersion)
      ? database.schemaVersion
      : null;
    health.revision = Number.isInteger(database?.revision)
      ? database.revision
      : null;
    health.seedVersion = Number.isInteger(database?.meta?.seedVersion)
      ? database.meta.seedVersion
      : null;
    const issues = validateDatabaseShape(database);
    health.issues = issues;
    health.valid = issues.length === 0;
    if (!health.valid) {
      health.error = ERROR_CODES.STORAGE_CORRUPT;
    }
  } catch {
    health.error = ERROR_CODES.STORAGE_CORRUPT;
  }

  return health;
}

/**
 * Subscribes to cross-tab changes of the database or session keys.
 * Returns an unsubscribe function. No UI is rendered here.
 */
export function subscribeToExternalChanges(handler) {
  if (typeof handler !== 'function') {
    return () => {};
  }
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }

  const listener = (event) => {
    if (
      event.key === null
      || event.key === STORAGE_KEYS.DB
      || event.key === STORAGE_KEYS.AUTH
    ) {
      handler({
        key: event.key,
        oldValue: event.oldValue,
        newValue: event.newValue,
      });
    }
  };

  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}
