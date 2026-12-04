/**
 * Student-specific repository helpers built on the generic collection
 * repository. Roll-number lookups are case-insensitive, matching the previous
 * MySQL collation and `StudentRepository.findByRollNo` behaviour.
 */

import { createRepository } from './baseRepository.js';
import { normalizeKey } from '../domain/validators.js';

/**
 * Maps a stored student to the snake_case shape the existing pages already
 * render (the Spring API used `spring.jackson.property-naming-strategy=SNAKE_CASE`).
 */
export function toStudentDto(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    roll_no: record.rollNo,
    full_name: record.fullName,
    email: record.email ?? null,
    phone: record.phone ?? null,
    course: record.course ?? null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

export function createStudentRepository(draft) {
  const repository = createRepository(draft, 'students');

  function findByRollNo(rollNo) {
    const key = normalizeKey(rollNo);
    if (!key) {
      return null;
    }
    return repository.find((record) => normalizeKey(record.rollNo) === key);
  }

  return {
    ...repository,

    /** List sorted ascending by ID, matching `StudentController.list()`. */
    list() {
      return repository.list().sort((left, right) => left.id - right.id);
    },

    findByRollNo,

    existsByRollNo(rollNo, options = {}) {
      const key = normalizeKey(rollNo);
      if (!key) {
        return false;
      }
      const excludeId = options.excludeId ?? null;
      return repository.exists(
        (record) => normalizeKey(record.rollNo) === key && record.id !== excludeId,
      );
    },

    toDto(record) {
      return toStudentDto(record);
    },
  };
}
