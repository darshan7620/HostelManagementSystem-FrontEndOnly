/**
 * Room-specific repository helpers built on the generic collection repository.
 * Room-number lookups are case-insensitive, matching the previous MySQL
 * collation, and listings follow the API's normalized room-number order.
 */

import { createRepository } from './baseRepository.js';
import { normalizeKey } from '../domain/validators.js';

/** Maps a stored room to the snake_case shape used by the existing Rooms page. */
export function toRoomDto(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    room_no: record.roomNo,
    block: record.block ?? null,
    capacity: record.capacity,
    status: record.status,
  };
}

export function createRoomRepository(draft) {
  const repository = createRepository(draft, 'rooms');

  return {
    ...repository,

    /** List sorted by normalized room number, matching `RoomController.list()`. */
    list() {
      return repository.list().sort((left, right) => {
        const first = normalizeKey(left.roomNo);
        const second = normalizeKey(right.roomNo);
        if (first < second) return -1;
        if (first > second) return 1;
        return left.id - right.id;
      });
    },

    findByRoomNo(roomNo) {
      const key = normalizeKey(roomNo);
      if (!key) {
        return null;
      }
      return repository.find((record) => normalizeKey(record.roomNo) === key);
    },

    existsByRoomNo(roomNo) {
      const key = normalizeKey(roomNo);
      if (!key) {
        return false;
      }
      return repository.exists((record) => normalizeKey(record.roomNo) === key);
    },

    toDto(record) {
      return toRoomDto(record);
    },
  };
}
