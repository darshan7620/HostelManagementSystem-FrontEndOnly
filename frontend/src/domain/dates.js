/**
 * Calendar-date helpers. Business records store plain `YYYY-MM-DD` dates
 * (mirroring the MySQL `DATE` columns) and `YYYY-MM` months, never
 * timezone-adjusted instants. Timestamps use ISO 8601 UTC strings.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

function pad2(value) {
  return String(value).padStart(2, '0');
}

/** Returns the local calendar date as `YYYY-MM-DD`. */
export function toLocalISODate(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export const todayLocalISO = toLocalISODate;

/** Validates a real calendar date in `YYYY-MM-DD` form. */
export function isValidISODate(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const match = ISO_DATE_RE.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
  );
}

/** Validates a `YYYY-MM` month string. */
export function isValidMonth(value) {
  if (typeof value !== 'string') {
    return false;
  }
  const match = MONTH_RE.exec(value);
  if (!match) {
    return false;
  }
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

/** Extracts `YYYY-MM` from a valid ISO date, or returns null. */
export function monthOf(isoDate) {
  return isValidISODate(isoDate) ? isoDate.slice(0, 7) : null;
}

/** Validates an ISO 8601 timestamp string. */
export function isValidTimestamp(value) {
  return typeof value === 'string'
    && value.length > 0
    && !Number.isNaN(Date.parse(value));
}

/**
 * An allocation is active when it has no end date or its end date has not
 * passed. Dates are compared as `YYYY-MM-DD` strings, which sorts correctly.
 */
export function isActiveAllocationOn(allocation, today = toLocalISODate()) {
  if (!allocation) {
    return false;
  }
  if (!allocation.toDate) {
    return true;
  }
  return allocation.toDate >= today;
}
