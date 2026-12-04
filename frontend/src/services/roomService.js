/**
 * Local Room Management service.
 *
 * Mirrors the migrated part of `RoomController`:
 *  - list all rooms sorted by normalized room number
 *  - list available rooms for the allocation dropdown, using active
 *    allocations and capacity
 *  - create a room with validation and a unique room number
 *
 * Assignment and allocation listing live in `allocationService`.
 */

import {
  DEFAULT_ROOM_CAPACITY,
  LIMITS,
  ROOM_STATUS,
  ROOM_STATUSES,
} from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isActiveAllocationOn, toLocalISODate } from '../domain/dates.js';
import { isOneOf } from '../domain/validators.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  createRoomRepository,
  toRoomDto,
} from '../repositories/roomRepository.js';

const DUPLICATE_ROOM_NO = 'Room number already exists';

/** Database metadata expects ISO timestamps, while tests may pass epoch ms. */
function databaseOptions(options = {}) {
  if (typeof options.now === 'number') {
    return { ...options, now: new Date(options.now).toISOString() };
  }
  return options;
}

function ensureDatabase(options = {}) {
  return bootstrapDatabase(databaseOptions(options)).database;
}

function hasKey(payload, key) {
  return (
    payload !== null
    && typeof payload === 'object'
    && Object.prototype.hasOwnProperty.call(payload, key)
  );
}

function pick(payload, ...keys) {
  for (const key of keys) {
    if (hasKey(payload, key)) {
      return { provided: true, value: payload[key] };
    }
  }
  return { provided: false, value: undefined };
}

function trimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validationError(field, message) {
  return new AppError(ERROR_CODES.VALIDATION_ERROR, message, {
    fields: { [field]: message },
  });
}

function conflictError(field, message) {
  return new AppError(ERROR_CODES.CONFLICT, message, {
    fields: { [field]: message },
  });
}

function requiredText(selection, field, label, max) {
  const text = trimmedString(selection.value);
  if (!text) {
    throw validationError(field, `${label} is required`);
  }
  if (text.length > max) {
    throw validationError(field, `${label} must be at most ${max} characters`);
  }
  return text;
}

function optionalText(selection, field, label, max) {
  if (!selection.provided) {
    return null;
  }
  const text = trimmedString(selection.value);
  if (!text) {
    return null;
  }
  if (text.length > max) {
    throw validationError(field, `${label} must be at most ${max} characters`);
  }
  return text;
}

function normalizeCapacity(selection) {
  if (!selection.provided || selection.value === null || selection.value === undefined) {
    return DEFAULT_ROOM_CAPACITY;
  }
  const value = typeof selection.value === 'string' && selection.value.trim() !== ''
    ? Number(selection.value)
    : selection.value;
  if (!Number.isInteger(value) || value < 1) {
    throw validationError('capacity', 'Capacity must be a positive integer');
  }
  return value;
}

function normalizeStatus(selection) {
  if (
    !selection.provided
    || selection.value === null
    || selection.value === undefined
    || selection.value === ''
  ) {
    return ROOM_STATUS.AVAILABLE;
  }
  const status = typeof selection.value === 'string'
    ? selection.value.trim().toLowerCase()
    : selection.value;
  if (!isOneOf(status, ROOM_STATUSES)) {
    throw validationError(
      'status',
      `Status must be one of: ${ROOM_STATUSES.join(', ')}`,
    );
  }
  return status;
}

function activeAllocationCount(database, roomId, today) {
  return database.roomAllocations.filter(
    (record) => record.roomId === roomId && isActiveAllocationOn(record, today),
  ).length;
}

/**
 * Rooms whose status is `available` and whose active allocation count is below
 * capacity. This is the plan's corrected availability rule.
 */
function isAvailable(room, database, today) {
  return (
    room.status === ROOM_STATUS.AVAILABLE
    && activeAllocationCount(database, room.id, today) < room.capacity
  );
}

/** All rooms sorted by normalized room number as snake_case DTOs. */
export function listRooms(options = {}) {
  const database = ensureDatabase(options);
  return createRoomRepository(database).list().map(toRoomDto);
}

/** Rooms that can still accept an allocation, in room-number order. */
export function listAvailableRooms(options = {}) {
  const database = ensureDatabase(options);
  const today = options.today || toLocalISODate();
  return createRoomRepository(database)
    .list()
    .filter((room) => isAvailable(room, database, today))
    .map(toRoomDto);
}

/** Creates a room after validating required fields and room-number uniqueness. */
export function createRoom(payload = {}, options = {}) {
  const roomNo = requiredText(
    pick(payload, 'room_no', 'roomNo'),
    'room_no',
    'Room number',
    LIMITS.roomNo,
  );
  const block = optionalText(pick(payload, 'block'), 'block', 'Block', LIMITS.roomBlock);
  const capacity = normalizeCapacity(pick(payload, 'capacity'));
  const status = normalizeStatus(pick(payload, 'status'));

  ensureDatabase(options);

  const inserted = transaction((draft, context) => {
    const repository = createRoomRepository(draft);
    if (repository.existsByRoomNo(roomNo)) {
      throw conflictError('room_no', DUPLICATE_ROOM_NO);
    }
    return repository.insert({
      roomNo,
      block,
      capacity,
      status,
      createdAt: context.now,
      updatedAt: context.now,
    });
  }, databaseOptions(options));

  return toRoomDto(inserted);
}
