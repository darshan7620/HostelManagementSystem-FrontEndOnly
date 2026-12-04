/**
 * Canonical localStorage key names. No other module should contain these
 * string literals.
 */
export const STORAGE_KEYS = Object.freeze({
  /** Complete application database (all business entities + metadata). */
  DB: 'hostel_ms_db',
  /** Authentication session only; deliberately separate from business data. */
  AUTH: 'hostel_auth',
  /** Last known-good snapshot written before migrations/imports/resets. */
  AUTO_BACKUP: 'hostel_ms_db_backup_auto',
  /** Prefix for quarantined raw values that failed parsing or validation. */
  CORRUPT_PREFIX: 'hostel_ms_db_corrupt_',
  /** One-time UI notice (for example, an invalidated legacy session). */
  NOTICE: 'hostel_ms_notice',
});
