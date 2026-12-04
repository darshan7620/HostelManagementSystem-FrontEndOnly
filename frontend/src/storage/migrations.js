/**
 * Ordered schema migrations. Each entry upgrades a single version:
 *
 *   { from: 1, to: 2, migrate(database) { ... return database; } }
 *
 * Version 1 is the initial schema, so the registry is intentionally empty.
 * Future migrations must be pure and must set `schemaVersion` to `to`.
 */

import { SCHEMA_VERSION } from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { cloneData } from '../domain/clone.js';

/** @type {Array<{from: number, to: number, migrate: (database: object) => object}>} */
export const migrations = [];

export function getMigration(fromVersion) {
  return migrations.find((migration) => migration.from === fromVersion) || null;
}

/**
 * Migrates a database copy up to `targetVersion` without modifying the input.
 * Downgrades are blocked rather than partially interpreted.
 */
export function migrateDatabase(database, targetVersion = SCHEMA_VERSION) {
  if (!database || typeof database !== 'object') {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'Saved data could not be read.',
    );
  }
  if (!Number.isInteger(database.schemaVersion)) {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'Saved data has no valid schema version.',
    );
  }
  if (database.schemaVersion > targetVersion) {
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      'This data was created by a newer version of the app. Update the app before opening it.',
    );
  }

  let current = cloneData(database);
  let guard = 0;

  while (current.schemaVersion < targetVersion) {
    guard += 1;
    if (guard > 100) {
      throw new AppError(ERROR_CODES.STORAGE_CORRUPT, 'Migration loop detected.');
    }
    const migration = getMigration(current.schemaVersion);
    if (!migration) {
      throw new AppError(
        ERROR_CODES.STORAGE_CORRUPT,
        `No migration path from schema version ${current.schemaVersion}.`,
      );
    }
    const next = migration.migrate(current);
    if (
      !next
      || typeof next !== 'object'
      || next.schemaVersion !== migration.to
    ) {
      throw new AppError(
        ERROR_CODES.STORAGE_CORRUPT,
        `Migration from version ${migration.from} to ${migration.to} did not produce the expected schema version.`,
      );
    }
    current = next;
  }

  return current;
}

export function hasMigrationPath(fromVersion, targetVersion = SCHEMA_VERSION) {
  if (!Number.isInteger(fromVersion) || !Number.isInteger(targetVersion)) {
    return false;
  }
  let version = fromVersion;
  let guard = 0;
  while (version < targetVersion) {
    guard += 1;
    if (guard > 100) {
      return false;
    }
    const migration = getMigration(version);
    if (!migration) {
      return false;
    }
    version = migration.to;
  }
  return version === targetVersion;
}
