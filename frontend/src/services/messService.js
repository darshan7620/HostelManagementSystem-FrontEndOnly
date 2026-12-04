/**
 * Local Mess Management service.
 *
 * Mirrors the migrated part of `MessController`/`MessBillingService`:
 *  - meal plans ordered by ID
 *  - attendance recording with student/date/meal validation and friendly
 *    duplicate prevention
 *  - attendance listing by date descending
 *  - monthly bill calculation from present attendance and meal-plan pricing
 *  - safe mess-fee generation that never duplicates a student/type/month fee
 *
 * Returns the existing snake_case DTOs so `MessPage` keeps its field usage.
 */

import {
  DEFAULT_MEAL_RATE,
  FEE_STATUS,
  FEE_TYPE,
  MEAL_TYPES,
} from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isValidISODate, isValidMonth } from '../domain/dates.js';
import { roundMoney } from '../domain/money.js';
import { isOneOf, isPositiveInteger } from '../domain/validators.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  createAttendanceRepository,
  toAttendanceDto,
} from '../repositories/attendanceRepository.js';
import { createFeeRepository } from '../repositories/feeRepository.js';
import {
  createMealPlanRepository,
  toMealPlanDto,
} from '../repositories/mealPlanRepository.js';
import { createStudentRepository } from '../repositories/studentRepository.js';

const STUDENT_NOT_FOUND = 'Student not found';
const DUPLICATE_ATTENDANCE = 'Attendance already recorded for this student, date, and meal.';
const INVALID_MONTH = 'Invalid month format. Use YYYY-MM (e.g. 2026-05)';
const ZERO_FEE = 'Mess fee amount must be greater than zero';
const LOCKED_FEE_MESSAGE = 'The recalculated bill is informational and will not overwrite the existing fee.';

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

function normalizeOptionalStudentId(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!isPositiveInteger(numeric)) {
    throw validationError('student_id', 'Student ID must be a positive integer');
  }
  return numeric;
}

function normalizeAttendanceDate(selection) {
  const value = trimmedString(selection.value);
  if (!value) {
    throw validationError('attendance_date', 'Attendance date is required');
  }
  if (!isValidISODate(value)) {
    throw validationError(
      'attendance_date',
      'Attendance date must be a valid date (YYYY-MM-DD)',
    );
  }
  return value;
}

function normalizeMealType(selection) {
  const value = trimmedString(selection.value).toLowerCase();
  if (!value) {
    throw validationError('meal_type', 'Meal type is required');
  }
  if (!isOneOf(value, MEAL_TYPES)) {
    throw validationError(
      'meal_type',
      `Meal type must be one of: ${MEAL_TYPES.join(', ')}`,
    );
  }
  return value;
}

function normalizePresent(selection) {
  if (!selection.provided || selection.value === undefined) {
    return true;
  }
  if (typeof selection.value !== 'boolean') {
    throw validationError('present', 'Present must be true or false');
  }
  return selection.value;
}

function normalizeMonthYear(value) {
  const month = trimmedString(value);
  if (!month) {
    throw validationError('month_year', 'Month is required');
  }
  if (!isValidMonth(month)) {
    throw validationError('month_year', INVALID_MONTH);
  }
  return month;
}

function ensureStudent(database, studentId) {
  if (!createStudentRepository(database).findById(studentId)) {
    throw new AppError(ERROR_CODES.NOT_FOUND, STUDENT_NOT_FOUND);
  }
}

/**
 * Builds the bill from a database snapshot so calculation and generation use
 * exactly the same rate and attendance rules.
 */
function buildBill(database, studentId, monthYear) {
  const plan = createMealPlanRepository(database).firstWithPerMealRate();
  const perMealRate = plan
    ? roundMoney(plan.perMealRate)
    : DEFAULT_MEAL_RATE;

  const mealsAttended = createAttendanceRepository(database)
    .list()
    .filter(
      (record) => record.studentId === studentId
        && typeof record.attendanceDate === 'string'
        && record.attendanceDate.startsWith(monthYear)
        && record.present === true,
    )
    .length;

  return {
    student_id: studentId,
    month_year: monthYear,
    meals_attended: mealsAttended,
    per_meal_rate: perMealRate,
    total_amount: roundMoney(mealsAttended * perMealRate),
  };
}

function toGeneratedFee(fee) {
  return {
    fee_record_id: fee.id,
    amount: fee.amount,
    status: fee.status,
  };
}

/** Meal plans in ascending ID order as snake_case DTOs. */
export function listMealPlans(options = {}) {
  const database = ensureDatabase(options);
  return createMealPlanRepository(database).list().map(toMealPlanDto);
}

/** Records attendance after validation, rejecting duplicate student/date/meal keys. */
export function recordAttendance(payload = {}, options = {}) {
  const studentId = normalizeRequiredId(
    pick(payload, 'student_id', 'studentId').value,
    'student_id',
    'Student ID',
  );
  const attendanceDate = normalizeAttendanceDate(
    pick(payload, 'attendance_date', 'attendanceDate'),
  );
  const mealType = normalizeMealType(pick(payload, 'meal_type', 'mealType'));
  const present = normalizePresent(pick(payload, 'present'));

  ensureDatabase(options);

  const inserted = transaction((draft, context) => {
    ensureStudent(draft, studentId);
    const repository = createAttendanceRepository(draft);
    if (repository.findByComposite(studentId, attendanceDate, mealType)) {
      throw conflictError('attendance_date', DUPLICATE_ATTENDANCE);
    }
    return repository.insert({
      studentId,
      attendanceDate,
      mealType,
      present,
      createdAt: context.now,
    });
  }, databaseOptions(options));

  return toAttendanceDto(inserted);
}

/** Attendance ordered by date descending, then ID descending. */
export function listAttendance({ studentId = null, ...options } = {}) {
  const filterId = normalizeOptionalStudentId(studentId);
  const database = ensureDatabase(options);
  return createAttendanceRepository(database)
    .list({ studentId: filterId })
    .map(toAttendanceDto);
}

/** Calculates a monthly bill without writing anything. */
export function calculateBill(studentId, monthYear, options = {}) {
  const normalizedStudentId = normalizeRequiredId(studentId, 'student_id', 'Student ID');
  const normalizedMonth = normalizeMonthYear(monthYear);
  const database = ensureDatabase(options);
  ensureStudent(database, normalizedStudentId);
  return buildBill(database, normalizedStudentId, normalizedMonth);
}

/**
 * Creates or updates the mess fee for a student/month.
 *
 * Pending fees without payments can be refreshed. Fees with any payment or a
 * non-pending status are protected: an identical amount is returned unchanged,
 * otherwise a CONFLICT explains that the bill is informational.
 */
export function generateMessFee(studentId, monthYear, options = {}) {
  const normalizedStudentId = normalizeRequiredId(studentId, 'student_id', 'Student ID');
  const normalizedMonth = normalizeMonthYear(monthYear);

  ensureDatabase(options);

  return transaction((draft, context) => {
    ensureStudent(draft, normalizedStudentId);
    const bill = buildBill(draft, normalizedStudentId, normalizedMonth);
    const repository = createFeeRepository(draft);
    const existing = repository.findByStudentTypeMonth(
      normalizedStudentId,
      FEE_TYPE.MESS,
      normalizedMonth,
    );

    if (!existing) {
      if (bill.total_amount <= 0) {
        throw validationError('amount', ZERO_FEE);
      }
      const inserted = repository.insert({
        studentId: normalizedStudentId,
        feeType: FEE_TYPE.MESS,
        amount: bill.total_amount,
        dueDate: null,
        status: FEE_STATUS.PENDING,
        monthYear: normalizedMonth,
        createdAt: context.now,
        updatedAt: context.now,
      });
      return toGeneratedFee(inserted);
    }

    const hasPayments = context.repository('payments').exists(
      (payment) => payment.feeRecordId === existing.id,
    );
    const locked = hasPayments || existing.status !== FEE_STATUS.PENDING;

    if (locked) {
      if (roundMoney(existing.amount) === bill.total_amount) {
        return toGeneratedFee(existing);
      }
      throw conflictError(
        'month_year',
        `Mess fee for ${normalizedMonth} already has payments or is not pending. ${LOCKED_FEE_MESSAGE}`,
      );
    }

    if (bill.total_amount <= 0) {
      throw validationError('amount', ZERO_FEE);
    }

    if (roundMoney(existing.amount) !== bill.total_amount) {
      const updated = repository.update(existing.id, {
        amount: bill.total_amount,
        updatedAt: context.now,
      });
      return toGeneratedFee(updated);
    }

    return toGeneratedFee(existing);
  }, databaseOptions(options));
}
