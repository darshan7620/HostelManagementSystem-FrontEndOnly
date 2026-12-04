/**
 * Thin, injectable wrapper around `window.localStorage`.
 *
 * Only this module touches the browser storage API directly. Every failure is
 * converted into an `AppError` with a stable code so callers can decide how to
 * recover instead of leaking raw DOM exceptions.
 */

import { AppError, ERROR_CODES } from '../domain/errors.js';

const PROBE_PREFIX = '__hostel_storage_probe__';

function defaultStorageProvider() {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    return window.localStorage || null;
  } catch {
    return null;
  }
}

function isQuotaError(error) {
  if (!error) {
    return false;
  }
  const name = error.name || '';
  return (
    name === 'QuotaExceededError'
    || name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || error.code === 22
    || error.code === 1014
  );
}

export function mapStorageError(error) {
  if (error instanceof AppError) {
    return error;
  }
  if (isQuotaError(error)) {
    return new AppError(
      ERROR_CODES.STORAGE_QUOTA,
      'Browser storage is full. Export a backup and remove old data.',
      { cause: error },
    );
  }
  return new AppError(
    ERROR_CODES.STORAGE_UNAVAILABLE,
    'Browser storage is unavailable. Enable site storage and reload.',
    { cause: error },
  );
}

export class LocalStorageAdapter {
  constructor(provider = defaultStorageProvider) {
    this.provider = provider;
  }

  getStorage() {
    let storage;
    try {
      storage = this.provider();
    } catch (error) {
      throw mapStorageError(error);
    }
    if (!storage) {
      throw new AppError(
        ERROR_CODES.STORAGE_UNAVAILABLE,
        'Browser storage is unavailable. Enable site storage and reload.',
      );
    }
    return storage;
  }

  /** Verifies that a write, read and delete all work. */
  probe() {
    try {
      const storage = this.getStorage();
      const key = `${PROBE_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      storage.setItem(key, '1');
      const value = storage.getItem(key);
      storage.removeItem(key);
      if (value !== '1') {
        throw new AppError(
          ERROR_CODES.STORAGE_UNAVAILABLE,
          'Browser storage is unavailable. Enable site storage and reload.',
        );
      }
      return true;
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  isAvailable() {
    try {
      this.probe();
      return true;
    } catch {
      return false;
    }
  }

  getItem(key) {
    try {
      return this.getStorage().getItem(key);
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  setItem(key, value) {
    try {
      this.getStorage().setItem(key, String(value));
    } catch (error) {
      throw mapStorageError(error);
    }
  }

  removeItem(key) {
    try {
      this.getStorage().removeItem(key);
    } catch (error) {
      throw mapStorageError(error);
    }
  }
}

export const localStorageAdapter = new LocalStorageAdapter();
export { defaultStorageProvider };
