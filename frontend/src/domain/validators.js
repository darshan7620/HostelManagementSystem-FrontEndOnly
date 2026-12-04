/**
 * Reusable validation primitives. Structural database validation lives in
 * `storage/schema.js`; later service layers can use the `assert*` helpers
 * for form and business validation.
 */

import { AppError, ERROR_CODES } from './errors.js';
import { isValidISODate, isValidMonth, isValidTimestamp } from './dates.js';
import { isFiniteNumber, isNonNegativeMoney, isPositiveMoney } from './money.js';

export function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Trims a string and converts an empty result to null. */
export function trimToNull(value) {
  if (typeof value !== 'string') {
    return value ?? null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Comparison key used for case-insensitive uniqueness checks. */
export function normalizeKey(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isPositiveInteger(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function isNonNegativeInteger(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isEmail(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const email = value.trim();
  if (email.length === 0 || email.length > 254) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isOneOf(value, allowed) {
  return Array.isArray(allowed) && allowed.includes(value);
}

export function hasMaxLength(value, max) {
  return typeof value === 'string' && value.length <= max;
}

/** Checks a trimmed string length is within `[min, max]`. */
export function hasTextWithin(value, min, max) {
  if (typeof value !== 'string') {
    return false;
  }
  const length = value.trim().length;
  return length >= min && length <= max;
}

/** Collects validation issues instead of throwing on the first problem. */
export class ValidationIssueCollector {
  constructor(limit = 100) {
    this.limit = limit;
    this.issues = [];
  }

  add(path, message) {
    if (this.issues.length < this.limit) {
      this.issues.push({ path, message });
    }
  }

  check(condition, path, message) {
    if (!condition) {
      this.add(path, message);
    }
    return Boolean(condition);
  }

  get hasIssues() {
    return this.issues.length > 0;
  }
}

function validationError(field, message) {
  return new AppError(ERROR_CODES.VALIDATION_ERROR, message, {
    fields: field ? { [field]: message } : null,
  });
}

export function assertRequiredString(value, field, { min = 1, max } = {}) {
  if (!isNonEmptyString(value)) {
    throw validationError(field, `${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw validationError(field, `${field} must be at least ${min} characters`);
  }
  if (max !== undefined && trimmed.length > max) {
    throw validationError(field, `${field} must be at most ${max} characters`);
  }
  return trimmed;
}

export function assertOptionalString(value, field, { max } = {}) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    throw validationError(field, `${field} must be text`);
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  if (max !== undefined && trimmed.length > max) {
    throw validationError(field, `${field} must be at most ${max} characters`);
  }
  return trimmed;
}

export function assertPositiveInteger(value, field) {
  if (!isPositiveInteger(value)) {
    throw validationError(field, `${field} must be a positive integer`);
  }
  return value;
}

export function assertNonNegativeInteger(value, field) {
  if (!isNonNegativeInteger(value)) {
    throw validationError(field, `${field} must be a non-negative integer`);
  }
  return value;
}

export function assertBoolean(value, field) {
  if (typeof value !== 'boolean') {
    throw validationError(field, `${field} must be true or false`);
  }
  return value;
}

export function assertOneOf(value, allowed, field) {
  if (!isOneOf(value, allowed)) {
    throw validationError(field, `${field} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

export function assertEmail(value, field) {
  if (!isEmail(value)) {
    throw validationError(field, `${field} must be a valid email address`);
  }
  return value.trim();
}

export function assertISODate(value, field, { optional = false } = {}) {
  if (value === null || value === undefined) {
    if (optional) {
      return null;
    }
    throw validationError(field, `${field} is required`);
  }
  if (!isValidISODate(value)) {
    throw validationError(field, `${field} must be a valid date (YYYY-MM-DD)`);
  }
  return value;
}

export function assertMonth(value, field, { optional = false } = {}) {
  if (value === null || value === undefined) {
    if (optional) {
      return null;
    }
    throw validationError(field, `${field} is required`);
  }
  if (!isValidMonth(value)) {
    throw validationError(field, `${field} must be a valid month (YYYY-MM)`);
  }
  return value;
}

export function assertTimestamp(value, field) {
  if (!isValidTimestamp(value)) {
    throw validationError(field, `${field} must be a valid timestamp`);
  }
  return value;
}

export function assertPositiveMoney(value, field) {
  if (!isFiniteNumber(value) || !isPositiveMoney(value)) {
    throw validationError(field, `${field} must be a positive amount`);
  }
  return value;
}

export function assertNonNegativeMoney(value, field) {
  if (!isFiniteNumber(value) || !isNonNegativeMoney(value)) {
    throw validationError(field, `${field} must be zero or greater`);
  }
  return value;
}
