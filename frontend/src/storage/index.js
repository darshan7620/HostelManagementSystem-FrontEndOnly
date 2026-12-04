/**
 * Public entry point for the local-storage infrastructure.
 *
 * UI code should import from this module (or from future service modules),
 * never directly from `window.localStorage`.
 */

export { STORAGE_KEYS } from './keys.js';

export {
  LocalStorageAdapter,
  localStorageAdapter,
  mapStorageError,
  defaultStorageProvider,
} from './localStorageAdapter.js';

export {
  parseDatabase,
  readDatabase,
  writeDatabase,
  transaction,
  bootstrapDatabase,
  nextSequenceValue,
  quarantineRawValue,
  getStorageHealth,
  subscribeToExternalChanges,
} from './database.js';

export {
  createEmptyDatabase,
  createEmptyCollections,
  createEmptySequences,
  createSeedDatabase,
  validateDatabaseShape,
  assertDatabaseShape,
  repairSequences,
} from './schema.js';

export {
  migrations,
  getMigration,
  migrateDatabase,
  hasMigrationPath,
} from './migrations.js';

export {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  buildBackupEnvelope,
  validateBackupEnvelope,
  createAutoBackup,
  readAutoBackup,
  restoreAutoBackup,
} from './backup.js';
