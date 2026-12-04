/**
 * Deep-clones plain JSON-like data so callers can never mutate the
 * authoritative in-memory copy of the local database.
 */
export function cloneData(value) {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}
