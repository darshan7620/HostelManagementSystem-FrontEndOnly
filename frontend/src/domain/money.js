/**
 * Money helpers. Amounts are stored as JavaScript numbers rounded to two
 * decimals, matching the previous `DECIMAL(10,2)` columns.
 */

import { MONEY_DECIMALS } from './constants.js';

const FACTOR = 10 ** MONEY_DECIMALS;

export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function roundMoney(value) {
  if (!isFiniteNumber(value)) {
    return 0;
  }
  return Math.round((value + Number.EPSILON) * FACTOR) / FACTOR;
}

/** Coerces numeric strings, returning NaN for anything non-numeric. */
export function toMoney(value) {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return isFiniteNumber(number) ? roundMoney(number) : NaN;
}

export function isMoney(value) {
  return isFiniteNumber(value) && Number.isFinite(roundMoney(value));
}

export function isPositiveMoney(value) {
  return isMoney(value) && roundMoney(value) > 0;
}

export function isNonNegativeMoney(value) {
  return isMoney(value) && roundMoney(value) >= 0;
}

export function sumMoney(values = []) {
  return roundMoney(
    values.reduce((total, value) => total + (isFiniteNumber(value) ? value : 0), 0),
  );
}

export function clampMoneyToZero(value) {
  const rounded = roundMoney(value);
  return rounded < 0 ? 0 : rounded;
}

export function subtractMoney(minuend, subtrahend) {
  const left = isFiniteNumber(minuend) ? minuend : 0;
  const right = isFiniteNumber(subtrahend) ? subtrahend : 0;
  return roundMoney(left - right);
}
