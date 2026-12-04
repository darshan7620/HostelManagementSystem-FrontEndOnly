/**
 * Local Student Management service.
 *
 * Mirrors the former `StudentController`/`StudentRepository` behaviour:
 *  - list sorted by ID; get by ID
 *  - required roll number and full name
 *  - case-insensitive unique roll number (excluding the edited student)
 *  - optional email/phone/course that normalise empty values to null
 *  - cascade delete across allocations, attendance, fee records and payments
 *
 * Returns snake_case DTOs so `StudentsPage` keeps its existing field usage.
 */

import { LIMITS } from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isEmail, isPositiveInteger } from '../domain/validators.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  createStudentRepository,
  toStudentDto,
} from '../repositories/studentRepository.js';

const STUDENT_NOT_FOUND = 'Student not found';
const DUPLICATE_ROLL_NO = 'Roll number already exists';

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

/**
 * Reads a value using the first matching alias and reports whether the field
 * was present at all (needed for partial updates).
 */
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

function notFoundError() {
  return new AppError(ERROR_CODES.NOT_FOUND, STUDENT_NOT_FOUND);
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
    return undefined;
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

function optionalEmail(selection, field, label, max) {
  if (!selection.provided) {
    return undefined;
  }
  const text = trimmedString(selection.value);
  if (!text) {
    return null;
  }
  if (text.length > max) {
    throw validationError(field, `${label} must be at most ${max} characters`);
  }
  if (!isEmail(text)) {
    throw validationError(field, 'Invalid email format');
  }
  return text;
}

function normalizeId(id) {
  const value = typeof id === 'string' && id.trim() !== '' ? Number(id) : id;
  if (!isPositiveInteger(value)) {
    throw notFoundError();
  }
  return value;
}

/** All students, sorted ascending by ID, as snake_case DTOs. */
export function listStudents(options = {}) {
  const database = ensureDatabase(options);
  return createStudentRepository(database).list().map(toStudentDto);
}

/** Returns one student or throws `NOT_FOUND` ("Student not found"). */
export function getStudent(id, options = {}) {
  const studentId = normalizeId(id);
  const database = ensureDatabase(options);
  const record = createStudentRepository(database).findById(studentId);
  if (!record) {
    throw notFoundError();
  }
  return toStudentDto(record);
}

/** Creates a student after validating required fields and roll uniqueness. */
export function createStudent(payload = {}, options = {}) {
  const rollNo = requiredText(
    pick(payload, 'roll_no', 'rollNo'),
    'roll_no',
    'Roll number',
    LIMITS.studentRollNo,
  );
  const fullName = requiredText(
    pick(payload, 'full_name', 'fullName'),
    'full_name',
    'Full name',
    LIMITS.studentFullName,
  );
  const email = optionalEmail(pick(payload, 'email'), 'email', 'Email', LIMITS.studentEmail);
  const phone = optionalText(pick(payload, 'phone'), 'phone', 'Phone', LIMITS.phone);
  const course = optionalText(pick(payload, 'course'), 'course', 'Course', LIMITS.studentCourse);

  ensureDatabase(options);

  const inserted = transaction((draft, context) => {
    const repository = createStudentRepository(draft);
    if (repository.existsByRollNo(rollNo)) {
      throw conflictError('roll_no', DUPLICATE_ROLL_NO);
    }
    return repository.insert({
      rollNo,
      fullName,
      email,
      phone,
      course,
      createdAt: context.now,
      updatedAt: context.now,
    });
  }, databaseOptions(options));

  return toStudentDto(inserted);
}

/**
 * Partially updates a student. Only provided fields change; roll uniqueness is
 * re-checked excluding the student being edited (fixes the old update bug).
 */
export function updateStudent(id, payload = {}, options = {}) {
  const studentId = normalizeId(id);

  const changes = {};

  const rollSelection = pick(payload, 'roll_no', 'rollNo');
  if (rollSelection.provided) {
    changes.rollNo = requiredText(
      rollSelection,
      'roll_no',
      'Roll number',
      LIMITS.studentRollNo,
    );
  }

  const nameSelection = pick(payload, 'full_name', 'fullName');
  if (nameSelection.provided) {
    changes.fullName = requiredText(
      nameSelection,
      'full_name',
      'Full name',
      LIMITS.studentFullName,
    );
  }

  const email = optionalEmail(pick(payload, 'email'), 'email', 'Email', LIMITS.studentEmail);
  if (email !== undefined) {
    changes.email = email;
  }

  const phone = optionalText(pick(payload, 'phone'), 'phone', 'Phone', LIMITS.phone);
  if (phone !== undefined) {
    changes.phone = phone;
  }

  const course = optionalText(pick(payload, 'course'), 'course', 'Course', LIMITS.studentCourse);
  if (course !== undefined) {
    changes.course = course;
  }

  ensureDatabase(options);

  const updated = transaction((draft, context) => {
    const repository = createStudentRepository(draft);
    if (!repository.findById(studentId)) {
      throw notFoundError();
    }
    if (
      changes.rollNo !== undefined
      && repository.existsByRollNo(changes.rollNo, { excludeId: studentId })
    ) {
      throw conflictError('roll_no', DUPLICATE_ROLL_NO);
    }
    return repository.update(studentId, { ...changes, updatedAt: context.now });
  }, databaseOptions(options));

  return toStudentDto(updated);
}

/**
 * Deletes a student and the dependent records that the previous database
 * removed via `ON DELETE CASCADE`: payments for the student's fees, fee
 * records, mess attendance and room allocations.
 */
export function deleteStudent(id, options = {}) {
  const studentId = normalizeId(id);
  ensureDatabase(options);

  transaction((draft, context) => {
    const repository = createStudentRepository(draft);
    if (!repository.findById(studentId)) {
      throw notFoundError();
    }

    const feeIds = new Set(
      draft.feeRecords
        .filter((record) => record.studentId === studentId)
        .map((record) => record.id),
    );

    context.repository('payments').removeWhere((record) => feeIds.has(record.feeRecordId));
    context.repository('feeRecords').removeWhere((record) => record.studentId === studentId);
    context.repository('messAttendance').removeWhere((record) => record.studentId === studentId);
    context.repository('roomAllocations').removeWhere((record) => record.studentId === studentId);
    repository.remove(studentId);
  }, databaseOptions(options));
}
