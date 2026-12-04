/**
 * Room-allocation repository helpers built on the generic collection
 * repository.
 *
 * Allocations are stored in insertion order (matching the previous
 * `findAll()` behaviour). An allocation is active when it has no end date or
 * its end date has not passed, as defined by the migration plan.
 */

import { createRepository } from './baseRepository.js';
import { isActiveAllocationOn, toLocalISODate } from '../domain/dates.js';

/** Maps a stored allocation to the snake_case shape used by the Rooms page. */
export function toAllocationDto(record, room = null) {
  if (!record) {
    return null;
  }
  const dto = {
    id: record.id,
    student_id: record.studentId,
    room_id: record.roomId,
    from_date: record.fromDate,
    to_date: record.toDate ?? null,
  };
  if (room && room.roomNo !== undefined) {
    dto.room_no = room.roomNo;
  }
  return dto;
}

export function createAllocationRepository(draft, options = {}) {
  const repository = createRepository(draft, 'roomAllocations');
  const today = options.today || toLocalISODate();

  return {
    ...repository,

    findActiveByStudent(studentId) {
      return repository.find(
        (record) => record.studentId === studentId && isActiveAllocationOn(record, today),
      );
    },

    findActiveByRoom(roomId) {
      return repository.filter(
        (record) => record.roomId === roomId && isActiveAllocationOn(record, today),
      );
    },

    countActiveByRoom(roomId) {
      return repository.filter(
        (record) => record.roomId === roomId && isActiveAllocationOn(record, today),
      ).length;
    },

    toDto(record, room = null) {
      return toAllocationDto(record, room);
    },
  };
}
