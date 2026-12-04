/**
 * Receptionist-specific repository helpers built on the generic collection
 * repository. All lookups are case-insensitive, matching the previous MySQL
 * collation and `ReceptionistRepository` behaviour.
 */

import { createRepository } from './baseRepository.js';
import { normalizeKey } from '../domain/validators.js';

/**
 * Maps a stored receptionist to the public snake_case profile shape used by
 * the existing UI. The password hash is deliberately never included.
 */
export function toReceptionistProfile(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    full_name: record.fullName,
    email: record.email,
    username: record.username,
    phone: record.phone ?? null,
  };
}

export function createReceptionistRepository(draft) {
  const repository = createRepository(draft, 'receptionists');

  function findByUsername(username) {
    const key = normalizeKey(username);
    if (!key) {
      return null;
    }
    return repository.find((record) => normalizeKey(record.username) === key);
  }

  function findByEmail(email) {
    const key = normalizeKey(email);
    if (!key) {
      return null;
    }
    return repository.find((record) => normalizeKey(record.email) === key);
  }

  return {
    ...repository,

    findByUsername,
    findByEmail,

    existsByUsername(username) {
      return findByUsername(username) !== null;
    },

    existsByEmail(email) {
      return findByEmail(email) !== null;
    },

    toProfile(record) {
      return toReceptionistProfile(record);
    },
  };
}
