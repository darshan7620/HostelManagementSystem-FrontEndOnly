/**
 * Backup envelope helpers. The same envelope is used for manual JSON exports
 * and for the automatic snapshot written before migrations and restores.
 *
 * `hostel_auth` is never included; only the business database is backed up.
 */

import { cloneData } from '../domain/clone.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { assertDatabaseShape, validateDatabaseShape } from './schema.js';
import { STORAGE_KEYS } from './keys.js';
import { localStorageAdapter } from './localStorageAdapter.js';

export const BACKUP_FORMAT = 'hostel-management-backup';
export const BACKUP_FORMAT_VERSION = 1;

/** Wraps a database in a portable export/backup envelope. */
export function buildBackupEnvelope(database, options = {}) {
  const {
    appVersion = '1.0.0',
    exportedAt = new Date().toISOString(),
  } = options;

  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: database.schemaVersion,
    appVersion,
    exportedAt,
    data: cloneData(database),
  };
}

/**
 * Validates a backup envelope and returns a cloned database. Throws
 * `IMPORT_INVALID` for any structural or relational problem.
 */
export function validateBackupEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object') {
    throw new AppError(ERROR_CODES.IMPORT_INVALID, 'This is not a Hostel Management backup file.');
  }
  if (envelope.format !== BACKUP_FORMAT) {
    throw new AppError(ERROR_CODES.IMPORT_INVALID, 'This is not a Hostel Management backup file.');
  }
  if (envelope.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new AppError(
      ERROR_CODES.IMPORT_INVALID,
      `Unsupported backup format version: ${envelope.formatVersion}.`,
    );
  }
  if (!Number.isInteger(envelope.schemaVersion)) {
    throw new AppError(ERROR_CODES.IMPORT_INVALID, 'The backup has no valid schema version.');
  }
  if (!envelope.data || typeof envelope.data !== 'object') {
    throw new AppError(ERROR_CODES.IMPORT_INVALID, 'The backup does not contain any data.');
  }
  if (envelope.data.schemaVersion !== envelope.schemaVersion) {
    throw new AppError(
      ERROR_CODES.IMPORT_INVALID,
      'The backup schema version does not match its data.',
    );
  }

  const issues = validateDatabaseShape(envelope.data);
  if (issues.length > 0) {
    const summary = issues
      .slice(0, 3)
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join('; ');
    throw new AppError(
      ERROR_CODES.IMPORT_INVALID,
      `The backup contains invalid data (${summary}).`,
      { fields: { issues } },
    );
  }

  return cloneData(envelope.data);
}

/** Writes the automatic backup key. Throws on quota/unavailable storage. */
export function createAutoBackup(database, options = {}) {
  const {
    adapter = localStorageAdapter,
    now = new Date().toISOString(),
  } = options;

  const envelope = buildBackupEnvelope(database, { exportedAt: now });
  const payload = {
    ...envelope,
    backupType: 'auto',
    backedUpAt: now,
  };
  adapter.setItem(STORAGE_KEYS.AUTO_BACKUP, JSON.stringify(payload));
  return payload;
}

/** Reads and validates the automatic backup, or returns null when absent. */
export function readAutoBackup(options = {}) {
  const { adapter = localStorageAdapter } = options;
  const raw = adapter.getItem(STORAGE_KEYS.AUTO_BACKUP);
  if (raw === null || raw === undefined || raw === '') {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'The automatic backup could not be read.',
      { cause: error },
    );
  }
  return validateBackupEnvelope(parsed);
}

/**
 * Restores the automatic backup over the current database. The caller must
 * have obtained explicit user confirmation first.
 */
export function restoreAutoBackup(options = {}) {
  const {
    adapter = localStorageAdapter,
    now = new Date().toISOString(),
  } = options;

  const data = readAutoBackup({ adapter });
  if (!data) {
    throw new AppError(ERROR_CODES.NOT_FOUND, 'No automatic backup is available.');
  }

  let revision = 0;
  const currentRaw = adapter.getItem(STORAGE_KEYS.DB);
  if (currentRaw) {
    try {
      revision = JSON.parse(currentRaw)?.revision ?? 0;
    } catch {
      revision = 0;
    }
  }

  const restored = cloneData(data);
  restored.revision = (Number.isInteger(revision) ? revision : 0) + 1;
  restored.meta = {
    ...(restored.meta || {}),
    updatedAt: now,
    lastBackupAt: now,
  };

  assertDatabaseShape(restored);
  adapter.setItem(STORAGE_KEYS.DB, JSON.stringify(restored));
  return restored;
}
