/**
 * Application error type shared by the storage, repository and (later)
 * service layers. The `code` is stable and machine-readable; `status`
 * mirrors the numeric status the previous REST API would have returned.
 */

export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  AUTH_INVALID: 'AUTH_INVALID',
  AUTH_INACTIVE: 'AUTH_INACTIVE',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  CRYPTO_UNAVAILABLE: 'CRYPTO_UNAVAILABLE',
  STORAGE_UNAVAILABLE: 'STORAGE_UNAVAILABLE',
  STORAGE_QUOTA: 'STORAGE_QUOTA',
  STORAGE_CORRUPT: 'STORAGE_CORRUPT',
  IMPORT_INVALID: 'IMPORT_INVALID',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
});

const STATUS_BY_CODE = Object.freeze({
  [ERROR_CODES.VALIDATION_ERROR]: 400,
  [ERROR_CODES.NOT_FOUND]: 404,
  [ERROR_CODES.CONFLICT]: 409,
  [ERROR_CODES.AUTH_INVALID]: 401,
  [ERROR_CODES.AUTH_INACTIVE]: 403,
  [ERROR_CODES.SESSION_EXPIRED]: 401,
  [ERROR_CODES.CRYPTO_UNAVAILABLE]: 500,
  [ERROR_CODES.STORAGE_UNAVAILABLE]: 503,
  [ERROR_CODES.STORAGE_QUOTA]: 507,
  [ERROR_CODES.STORAGE_CORRUPT]: 500,
  [ERROR_CODES.IMPORT_INVALID]: 400,
  [ERROR_CODES.INTERNAL_ERROR]: 500,
});

export class AppError extends Error {
  constructor(code, message, options = {}) {
    super(message || 'Unexpected error');
    this.name = 'AppError';
    this.code = code || ERROR_CODES.INTERNAL_ERROR;
    this.status = options.status ?? STATUS_BY_CODE[this.code] ?? 500;
    this.fields = options.fields ?? null;
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }
}

export function isAppError(value) {
  return value instanceof AppError;
}

export function statusForCode(code) {
  return STATUS_BY_CODE[code] ?? 500;
}

export function toAppError(error, fallbackMessage = 'Unexpected error') {
  if (error instanceof AppError) {
    return error;
  }
  const message = error && typeof error.message === 'string' && error.message
    ? error.message
    : fallbackMessage;
  return new AppError(ERROR_CODES.INTERNAL_ERROR, message, { cause: error });
}
