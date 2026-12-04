/**
 * Generic collection repository foundation.
 *
 * A repository is always created against a transaction draft, never against
 * the live database. Services will compose these helpers for domain-specific
 * rules in later phases. Lookups return cloned records so callers cannot
 * mutate the draft accidentally.
 */

import { cloneData } from '../domain/clone.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';

function ensureCollection(draft, collectionName) {
  if (!draft || typeof draft !== 'object') {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'A database draft is required.');
  }
  const rows = draft[collectionName];
  if (!Array.isArray(rows)) {
    throw new AppError(
      ERROR_CODES.INTERNAL_ERROR,
      `Unknown collection: ${collectionName}`,
    );
  }
  if (!draft.sequences || typeof draft.sequences !== 'object') {
    throw new AppError(ERROR_CODES.INTERNAL_ERROR, 'Database sequences are missing.');
  }
  return rows;
}

export function createRepository(draft, collectionName) {
  const rows = ensureCollection(draft, collectionName);

  function nextId() {
    const sequence = Number.isInteger(draft.sequences[collectionName])
      ? draft.sequences[collectionName]
      : 0;
    const highest = rows.reduce(
      (max, row) => (Number.isInteger(row?.id) && row.id > max ? row.id : max),
      0,
    );
    return Math.max(sequence, highest) + 1;
  }

  function bumpSequence(id) {
    const sequence = Number.isInteger(draft.sequences[collectionName])
      ? draft.sequences[collectionName]
      : 0;
    if (id > sequence) {
      draft.sequences[collectionName] = id;
    }
  }

  return {
    collectionName,

    list() {
      return rows.map((row) => cloneData(row));
    },

    count() {
      return rows.length;
    },

    findById(id) {
      const found = rows.find((row) => row.id === id);
      return found ? cloneData(found) : null;
    },

    find(predicate) {
      if (typeof predicate !== 'function') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'A predicate function is required.');
      }
      const found = rows.find(predicate);
      return found ? cloneData(found) : null;
    },

    filter(predicate) {
      if (typeof predicate !== 'function') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'A predicate function is required.');
      }
      return rows.filter(predicate).map((row) => cloneData(row));
    },

    exists(predicate) {
      if (typeof predicate !== 'function') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'A predicate function is required.');
      }
      return rows.some(predicate);
    },

    nextId,

    insert(record) {
      if (!record || typeof record !== 'object') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'A record is required.');
      }
      const id = record.id === undefined || record.id === null ? nextId() : record.id;
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Record id must be a positive integer.');
      }
      if (rows.some((row) => row.id === id)) {
        throw new AppError(
          ERROR_CODES.CONFLICT,
          `A record with id ${id} already exists in ${collectionName}.`,
        );
      }
      const inserted = { ...cloneData(record), id };
      rows.push(inserted);
      bumpSequence(id);
      return cloneData(inserted);
    },

    update(id, changes) {
      const index = rows.findIndex((row) => row.id === id);
      if (index === -1) {
        throw new AppError(
          ERROR_CODES.NOT_FOUND,
          `Record ${id} was not found in ${collectionName}.`,
        );
      }
      if (!changes || typeof changes !== 'object') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Changes are required.');
      }
      const updated = { ...rows[index], ...cloneData(changes), id };
      rows[index] = updated;
      return cloneData(updated);
    },

    remove(id) {
      const index = rows.findIndex((row) => row.id === id);
      if (index === -1) {
        return null;
      }
      const [removed] = rows.splice(index, 1);
      return cloneData(removed);
    },

    removeWhere(predicate) {
      if (typeof predicate !== 'function') {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'A predicate function is required.');
      }
      const removed = [];
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (predicate(rows[index])) {
          removed.push(rows.splice(index, 1)[0]);
        }
      }
      return removed.reverse().map((row) => cloneData(row));
    },

    replaceAll(records) {
      if (!Array.isArray(records)) {
        throw new AppError(ERROR_CODES.VALIDATION_ERROR, 'Records must be an array.');
      }
      rows.length = 0;
      for (const record of records) {
        rows.push(cloneData(record));
      }
      draft.sequences[collectionName] = rows.reduce(
        (max, row) => (Number.isInteger(row?.id) && row.id > max ? row.id : max),
        0,
      );
      return rows.map((row) => cloneData(row));
    },
  };
}
