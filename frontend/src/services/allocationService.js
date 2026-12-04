/**
 * Local Room Allocation service.
 *
 * Mirrors the migrated part of `RoomController`:
 *  - assign an existing student to an existing room
 *  - list allocations with resolved room numbers
 *
 * The migration plan's corrective rules are applied:
 *  - the student and room must exist
 *  - a student may only have one active allocation
 *  - a room may not exceed its capacity in active allocations
 *  - room status becomes `occupied` only when capacity is reached
 *
 * Checkout/unassignment is intentionally not added because it does not exist
 * in the current application.
 */

import { ROOM_STATUS } from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isValidISODate, toLocalISODate } from '../domain/dates.js';
import { isPositiveInteger } from '../domain/validators.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  createAllocationRepository,
  toAllocationDto,
} from '../repositories/allocationRepository.js';
import { createRoomRepository } from '../repositories/roomRepository.js';
import { createStudentRepository } from '../repositories/studentRepository.js';

const STUDENT_NOT_FOUND = 'Student not found';
const ROOM_NOT_FOUND = 'Room not found';
const ROOM_NOT_AVAILABLE = 'Room is not available';
const STUDENT_ALREADY_ALLOCATED = 'Student already has an active room allocation';
const ROOM_FULL = 'Room is full';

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

function normalizeRequiredId(value, field, label) {
  if (value === null || value === undefined) {
    throw validationError(field, `${label} is required`);
  }
  if (typeof value === 'string' && value.trim() === '') {
    throw validationError(field, `${label} is required`);
  }
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!isPositiveInteger(numeric)) {
    throw validationError(field, `${label} must be a positive integer`);
  }
  return numeric;
}

function normalizeFromDate(selection) {
  const value = trimmedString(selection.value);
  if (!value) {
    throw validationError('from_date', 'From date is required');
  }
  if (!isValidISODate(value)) {
    throw validationError('from_date', 'From date must be a valid date (YYYY-MM-DD)');
  }
  return value;
}

/**
 * Assigns a student to a room and updates the room status in the same
 * transaction. Returns the snake_case allocation DTO used by the page.
 */
export function assignRoom(payload = {}, options = {}) {
  const studentId = normalizeRequiredId(
    pick(payload, 'student_id', 'studentId').value,
    'student_id',
    'Student ID',
  );
  const roomId = normalizeRequiredId(
    pick(payload, 'room_id', 'roomId').value,
    'room_id',
    'Room ID',
  );
  const fromDate = normalizeFromDate(pick(payload, 'from_date', 'fromDate'));
  const today = options.today || toLocalISODate();

  ensureDatabase(options);

  return transaction((draft, context) => {
    if (!createStudentRepository(draft).findById(studentId)) {
      throw new AppError(ERROR_CODES.NOT_FOUND, STUDENT_NOT_FOUND);
    }

    const rooms = createRoomRepository(draft);
    const room = rooms.findById(roomId);
    if (!room) {
      throw new AppError(ERROR_CODES.NOT_FOUND, ROOM_NOT_FOUND);
    }
    if (room.status === ROOM_STATUS.MAINTENANCE) {
      throw conflictError('room_id', ROOM_NOT_AVAILABLE);
    }

    const allocations = createAllocationRepository(draft, { today });
    if (allocations.findActiveByStudent(studentId)) {
      throw conflictError('student_id', STUDENT_ALREADY_ALLOCATED);
    }
    if (allocations.countActiveByRoom(roomId) >= room.capacity) {
      throw conflictError('room_id', ROOM_FULL);
    }

    const record = allocations.insert({
      studentId,
      roomId,
      fromDate,
      toDate: null,
      createdAt: context.now,
    });

    const activeCount = allocations.countActiveByRoom(roomId);
    const nextStatus = activeCount >= room.capacity
      ? ROOM_STATUS.OCCUPIED
      : ROOM_STATUS.AVAILABLE;
    if (room.status !== nextStatus) {
      rooms.update(roomId, { status: nextStatus, updatedAt: context.now });
    }

    return toAllocationDto(record, room);
  }, databaseOptions(options));
}

/** All allocations in insertion order with resolved room numbers. */
export function listAllocations(options = {}) {
  const database = ensureDatabase(options);
  const rooms = createRoomRepository(database);
  const allocations = createAllocationRepository(database, {
    today: options.today || toLocalISODate(),
  });

  return allocations.list().map((record) => {
    const room = rooms.findById(record.roomId);
    return toAllocationDto(record, room);
  });
}
