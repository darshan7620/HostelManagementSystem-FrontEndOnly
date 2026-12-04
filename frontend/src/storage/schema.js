/**
 * Versioned local-storage schema: envelope factory, seed factory, structural
 * validation and sequence repair.
 *
 * The document is one JSON object stored under a single key. Collections use
 * camelCase internally; later service layers map records to the snake_case
 * shapes the existing pages already render.
 */

import {
  APP_NAME,
  COLLECTIONS,
  FEE_STATUSES,
  FEE_TYPES,
  LIMITS,
  MEAL_TYPES,
  ROOM_STATUS,
  ROOM_STATUSES,
  SCHEMA_VERSION,
  SEED_VERSION,
} from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isValidISODate, isValidMonth, isValidTimestamp } from '../domain/dates.js';
import { isFiniteNumber, isNonNegativeMoney, isPositiveMoney } from '../domain/money.js';
import {
  ValidationIssueCollector,
  hasMaxLength,
  hasTextWithin,
  isEmail,
  isNonEmptyString,
  isNonNegativeInteger,
  isOneOf,
  isPlainObject,
  isPositiveInteger,
  normalizeKey,
} from '../domain/validators.js';

/** All collections with empty arrays, in canonical order. */
export function createEmptyCollections() {
  const collections = {};
  for (const name of COLLECTIONS) {
    collections[name] = [];
  }
  return collections;
}

/** All ID sequences reset to zero. */
export function createEmptySequences() {
  const sequences = {};
  for (const name of COLLECTIONS) {
    sequences[name] = 0;
  }
  return sequences;
}

/** Returns a valid but completely empty database envelope. */
export function createEmptyDatabase(now = new Date().toISOString()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    meta: {
      appName: APP_NAME,
      createdAt: now,
      updatedAt: now,
      seededAt: null,
      seedVersion: 0,
      lastBackupAt: null,
      lastMigrationAt: null,
    },
    sequences: createEmptySequences(),
    ...createEmptyCollections(),
  };
}

/**
 * Seed data mirroring `database/seed.sql`:
 *   2 students, 3 rooms, 2 meal plans, and deliberately no receptionist.
 */
export function createSeedDatabase(now = new Date().toISOString()) {
  const database = createEmptyDatabase(now);
  database.meta.seededAt = now;
  database.meta.seedVersion = SEED_VERSION;

  database.students = [
    {
      id: 1,
      rollNo: 'CS2024001',
      fullName: 'Rahul Sharma',
      email: 'rahul@college.edu',
      phone: '9876543210',
      course: 'B.Tech CSE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      rollNo: 'CS2024002',
      fullName: 'Priya Patel',
      email: 'priya@college.edu',
      phone: '9876543211',
      course: 'B.Tech ECE',
      createdAt: now,
      updatedAt: now,
    },
  ];

  database.rooms = [
    {
      id: 1,
      roomNo: 'A-101',
      block: 'Block A',
      capacity: 2,
      status: ROOM_STATUS.AVAILABLE,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      roomNo: 'A-102',
      block: 'Block A',
      capacity: 2,
      status: ROOM_STATUS.AVAILABLE,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 3,
      roomNo: 'B-201',
      block: 'Block B',
      capacity: 3,
      status: ROOM_STATUS.AVAILABLE,
      createdAt: now,
      updatedAt: now,
    },
  ];

  database.mealPlans = [
    {
      id: 1,
      planName: 'Standard',
      monthlyRate: 4500,
      perMealRate: 50,
      createdAt: now,
    },
    {
      id: 2,
      planName: 'Premium',
      monthlyRate: 6000,
      perMealRate: 65,
      createdAt: now,
    },
  ];

  database.sequences = {
    receptionists: 0,
    students: 2,
    rooms: 3,
    roomAllocations: 0,
    mealPlans: 2,
    messAttendance: 0,
    feeRecords: 0,
    payments: 0,
  };

  return database;
}

function isOptionalString(value, max) {
  return value === null || value === undefined
    || (typeof value === 'string' && value.length <= max);
}

function isOptionalEmail(value, max) {
  return value === null || value === undefined
    || (isEmail(value) && value.trim().length <= max);
}

function isOptionalDate(value) {
  return value === null || value === undefined || isValidISODate(value);
}

function isOptionalMonth(value) {
  return value === null || value === undefined || isValidMonth(value);
}

function collectIds(rows) {
  if (!Array.isArray(rows)) {
    return new Set();
  }
  return new Set(
    rows
      .filter(isPlainObject)
      .map((row) => row.id)
      .filter(isPositiveInteger),
  );
}

function validateMeta(meta, collector) {
  if (!collector.check(isPlainObject(meta), 'meta', 'meta must be an object')) {
    return;
  }
  collector.check(
    isNonEmptyString(meta.appName),
    'meta.appName',
    'meta.appName is required',
  );
  collector.check(
    isValidTimestamp(meta.createdAt),
    'meta.createdAt',
    'meta.createdAt must be a valid timestamp',
  );
  collector.check(
    isValidTimestamp(meta.updatedAt),
    'meta.updatedAt',
    'meta.updatedAt must be a valid timestamp',
  );
  collector.check(
    meta.seededAt === null || isValidTimestamp(meta.seededAt),
    'meta.seededAt',
    'meta.seededAt must be null or a valid timestamp',
  );
  collector.check(
    isNonNegativeInteger(meta.seedVersion),
    'meta.seedVersion',
    'meta.seedVersion must be a non-negative integer',
  );
  collector.check(
    meta.lastBackupAt === null || isValidTimestamp(meta.lastBackupAt),
    'meta.lastBackupAt',
    'meta.lastBackupAt must be null or a valid timestamp',
  );
  collector.check(
    meta.lastMigrationAt === null || isValidTimestamp(meta.lastMigrationAt),
    'meta.lastMigrationAt',
    'meta.lastMigrationAt must be null or a valid timestamp',
  );
}

function validateSequences(sequences, collector) {
  if (!collector.check(isPlainObject(sequences), 'sequences', 'sequences must be an object')) {
    return;
  }
  for (const name of COLLECTIONS) {
    collector.check(
      isNonNegativeInteger(sequences[name]),
      `sequences.${name}`,
      `sequences.${name} must be a non-negative integer`,
    );
  }
}

function validateTimestamps(record, path, collector, { updated = true } = {}) {
  collector.check(
    isValidTimestamp(record.createdAt),
    `${path}.createdAt`,
    'createdAt must be a valid timestamp',
  );
  if (updated) {
    collector.check(
      isValidTimestamp(record.updatedAt),
      `${path}.updatedAt`,
      'updatedAt must be a valid timestamp',
    );
  }
}

function validateReceptionist(record, path, _context, collector) {
  collector.check(
    hasTextWithin(record.fullName, 1, LIMITS.receptionistFullName),
    `${path}.fullName`,
    `fullName is required and must be at most ${LIMITS.receptionistFullName} characters`,
  );
  collector.check(
    isEmail(record.email) && hasMaxLength(record.email.trim(), LIMITS.receptionistEmail),
    `${path}.email`,
    'email must be a valid email address',
  );
  collector.check(
    hasTextWithin(
      record.username,
      LIMITS.receptionistUsernameMin,
      LIMITS.receptionistUsername,
    ),
    `${path}.username`,
    `username must be ${LIMITS.receptionistUsernameMin}-${LIMITS.receptionistUsername} characters`,
  );
  collector.check(
    isNonEmptyString(record.passwordHash) && hasMaxLength(record.passwordHash, 255),
    `${path}.passwordHash`,
    'passwordHash is required',
  );
  collector.check(
    isOptionalString(record.phone, LIMITS.phone),
    `${path}.phone`,
    `phone must be at most ${LIMITS.phone} characters`,
  );
  collector.check(
    typeof record.active === 'boolean',
    `${path}.active`,
    'active must be true or false',
  );
  validateTimestamps(record, path, collector);
}

function validateStudent(record, path, _context, collector) {
  collector.check(
    hasTextWithin(record.rollNo, 1, LIMITS.studentRollNo),
    `${path}.rollNo`,
    `rollNo is required and must be at most ${LIMITS.studentRollNo} characters`,
  );
  collector.check(
    hasTextWithin(record.fullName, 1, LIMITS.studentFullName),
    `${path}.fullName`,
    `fullName is required and must be at most ${LIMITS.studentFullName} characters`,
  );
  collector.check(
    isOptionalEmail(record.email, LIMITS.studentEmail),
    `${path}.email`,
    'email must be a valid email address or null',
  );
  collector.check(
    isOptionalString(record.phone, LIMITS.phone),
    `${path}.phone`,
    `phone must be at most ${LIMITS.phone} characters`,
  );
  collector.check(
    isOptionalString(record.course, LIMITS.studentCourse),
    `${path}.course`,
    `course must be at most ${LIMITS.studentCourse} characters`,
  );
  validateTimestamps(record, path, collector);
}

function validateRoom(record, path, _context, collector) {
  collector.check(
    hasTextWithin(record.roomNo, 1, LIMITS.roomNo),
    `${path}.roomNo`,
    `roomNo is required and must be at most ${LIMITS.roomNo} characters`,
  );
  collector.check(
    isOptionalString(record.block, LIMITS.roomBlock),
    `${path}.block`,
    `block must be at most ${LIMITS.roomBlock} characters`,
  );
  collector.check(
    isPositiveInteger(record.capacity),
    `${path}.capacity`,
    'capacity must be a positive integer',
  );
  collector.check(
    isOneOf(record.status, ROOM_STATUSES),
    `${path}.status`,
    `status must be one of: ${ROOM_STATUSES.join(', ')}`,
  );
  validateTimestamps(record, path, collector);
}

function validateAllocation(record, path, context, collector) {
  collector.check(
    isPositiveInteger(record.studentId) && context.studentIds.has(record.studentId),
    `${path}.studentId`,
    'studentId must reference an existing student',
  );
  collector.check(
    isPositiveInteger(record.roomId) && context.roomIds.has(record.roomId),
    `${path}.roomId`,
    'roomId must reference an existing room',
  );
  collector.check(
    isValidISODate(record.fromDate),
    `${path}.fromDate`,
    'fromDate must be a valid date (YYYY-MM-DD)',
  );
  collector.check(
    isOptionalDate(record.toDate),
    `${path}.toDate`,
    'toDate must be null or a valid date (YYYY-MM-DD)',
  );
  if (isValidISODate(record.fromDate) && isValidISODate(record.toDate) && record.toDate < record.fromDate) {
    collector.add(`${path}.toDate`, 'toDate cannot be before fromDate');
  }
  validateTimestamps(record, path, collector, { updated: false });
}

function validateMealPlan(record, path, _context, collector) {
  collector.check(
    hasTextWithin(record.planName, 1, LIMITS.mealPlanName),
    `${path}.planName`,
    `planName is required and must be at most ${LIMITS.mealPlanName} characters`,
  );
  collector.check(
    isFiniteNumber(record.monthlyRate) && isNonNegativeMoney(record.monthlyRate),
    `${path}.monthlyRate`,
    'monthlyRate must be zero or greater',
  );
  collector.check(
    record.perMealRate === null
      || record.perMealRate === undefined
      || (isFiniteNumber(record.perMealRate) && isNonNegativeMoney(record.perMealRate)),
    `${path}.perMealRate`,
    'perMealRate must be null or zero or greater',
  );
  validateTimestamps(record, path, collector, { updated: false });
}

function validateAttendance(record, path, context, collector) {
  collector.check(
    isPositiveInteger(record.studentId) && context.studentIds.has(record.studentId),
    `${path}.studentId`,
    'studentId must reference an existing student',
  );
  collector.check(
    isValidISODate(record.attendanceDate),
    `${path}.attendanceDate`,
    'attendanceDate must be a valid date (YYYY-MM-DD)',
  );
  collector.check(
    isOneOf(record.mealType, MEAL_TYPES),
    `${path}.mealType`,
    `mealType must be one of: ${MEAL_TYPES.join(', ')}`,
  );
  collector.check(
    typeof record.present === 'boolean',
    `${path}.present`,
    'present must be true or false',
  );
  validateTimestamps(record, path, collector, { updated: false });
}

function validateFeeRecord(record, path, context, collector) {
  collector.check(
    isPositiveInteger(record.studentId) && context.studentIds.has(record.studentId),
    `${path}.studentId`,
    'studentId must reference an existing student',
  );
  collector.check(
    isOneOf(record.feeType, FEE_TYPES),
    `${path}.feeType`,
    `feeType must be one of: ${FEE_TYPES.join(', ')}`,
  );
  collector.check(
    isFiniteNumber(record.amount) && isPositiveMoney(record.amount),
    `${path}.amount`,
    'amount must be a positive amount',
  );
  collector.check(
    isOptionalDate(record.dueDate),
    `${path}.dueDate`,
    'dueDate must be null or a valid date (YYYY-MM-DD)',
  );
  collector.check(
    isOptionalMonth(record.monthYear),
    `${path}.monthYear`,
    'monthYear must be null or a valid month (YYYY-MM)',
  );
  collector.check(
    isOneOf(record.status, FEE_STATUSES),
    `${path}.status`,
    `status must be one of: ${FEE_STATUSES.join(', ')}`,
  );
  validateTimestamps(record, path, collector);
}

function validatePayment(record, path, context, collector) {
  collector.check(
    isPositiveInteger(record.feeRecordId) && context.feeRecordIds.has(record.feeRecordId),
    `${path}.feeRecordId`,
    'feeRecordId must reference an existing fee record',
  );
  collector.check(
    isFiniteNumber(record.amountPaid) && isPositiveMoney(record.amountPaid),
    `${path}.amountPaid`,
    'amountPaid must be a positive amount',
  );
  collector.check(
    isValidISODate(record.paymentDate),
    `${path}.paymentDate`,
    'paymentDate must be a valid date (YYYY-MM-DD)',
  );
  collector.check(
    hasTextWithin(record.mode, 1, LIMITS.paymentMode),
    `${path}.mode`,
    `mode is required and must be at most ${LIMITS.paymentMode} characters`,
  );
  collector.check(
    hasTextWithin(record.receiptNo, 1, LIMITS.receiptNo),
    `${path}.receiptNo`,
    `receiptNo is required and must be at most ${LIMITS.receiptNo} characters`,
  );
  validateTimestamps(record, path, collector, { updated: false });
}

const ENTITY_VALIDATORS = {
  receptionists: validateReceptionist,
  students: validateStudent,
  rooms: validateRoom,
  roomAllocations: validateAllocation,
  mealPlans: validateMealPlan,
  messAttendance: validateAttendance,
  feeRecords: validateFeeRecord,
  payments: validatePayment,
};

function checkUnique(rows, keyFn, collection, label, collector) {
  const seen = new Set();
  rows.forEach((row, index) => {
    if (!isPlainObject(row)) {
      return;
    }
    const key = keyFn(row);
    if (key === null || key === undefined || key === '') {
      return;
    }
    if (seen.has(key)) {
      collector.add(`${collection}[${index}]`, `duplicate ${label}: ${key}`);
    } else {
      seen.add(key);
    }
  });
}

function validateUniqueness(name, rows, collector) {
  checkUnique(rows, (row) => (isPositiveInteger(row.id) ? String(row.id) : ''), name, 'id', collector);

  switch (name) {
    case 'receptionists':
      checkUnique(rows, (row) => normalizeKey(row.username), name, 'username', collector);
      checkUnique(rows, (row) => normalizeKey(row.email), name, 'email', collector);
      break;
    case 'students':
      checkUnique(rows, (row) => normalizeKey(row.rollNo), name, 'roll number', collector);
      break;
    case 'rooms':
      checkUnique(rows, (row) => normalizeKey(row.roomNo), name, 'room number', collector);
      break;
    case 'messAttendance':
      checkUnique(
        rows,
        (row) => `${row.studentId}|${row.attendanceDate}|${row.mealType}`,
        name,
        'attendance entry',
        collector,
      );
      break;
    case 'payments':
      checkUnique(rows, (row) => normalizeKey(row.receiptNo), name, 'receipt number', collector);
      break;
    default:
      break;
  }
}

/**
 * Returns a list of structural/relational issues. An empty array means the
 * database can be used safely.
 */
export function validateDatabaseShape(database) {
  const collector = new ValidationIssueCollector();

  if (!isPlainObject(database)) {
    collector.add('database', 'Database must be an object');
    return collector.issues;
  }

  collector.check(
    isPositiveInteger(database.schemaVersion),
    'schemaVersion',
    'schemaVersion must be a positive integer',
  );
  collector.check(
    isNonNegativeInteger(database.revision),
    'revision',
    'revision must be a non-negative integer',
  );

  validateMeta(database.meta, collector);
  validateSequences(database.sequences, collector);

  const context = {
    studentIds: collectIds(database.students),
    roomIds: collectIds(database.rooms),
    feeRecordIds: collectIds(database.feeRecords),
  };

  for (const name of COLLECTIONS) {
    if (!Array.isArray(database[name])) {
      collector.add(name, `${name} must be an array`);
      continue;
    }
    const validateEntity = ENTITY_VALIDATORS[name];
    database[name].forEach((record, index) => {
      const path = `${name}[${index}]`;
      if (!isPlainObject(record)) {
        collector.add(path, 'record must be an object');
        return;
      }
      validateEntity(record, path, context, collector);
    });
    validateUniqueness(name, database[name], collector);
  }

  return collector.issues;
}

/** Throws `STORAGE_CORRUPT` when the database shape is not usable. */
export function assertDatabaseShape(database) {
  const issues = validateDatabaseShape(database);
  if (issues.length > 0) {
    const summary = issues
      .slice(0, 3)
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join('; ');
    const suffix = issues.length > 3 ? ` (+${issues.length - 3} more)` : '';
    throw new AppError(
      ERROR_CODES.STORAGE_CORRUPT,
      `Saved data is invalid (${summary})${suffix}`,
      { fields: { issues } },
    );
  }
  return database;
}

/**
 * Raises any sequence that is lower than the highest existing ID. This is a
 * non-destructive repair used only for the in-memory copy; the next write
 * persists it. It never lowers a sequence, so deleted IDs are not reused.
 */
export function repairSequences(database) {
  if (!isPlainObject(database) || !isPlainObject(database.sequences)) {
    return false;
  }
  let changed = false;
  for (const name of COLLECTIONS) {
    const rows = Array.isArray(database[name]) ? database[name] : [];
    const highest = rows.reduce(
      (max, row) => (isPlainObject(row) && isPositiveInteger(row.id) && row.id > max ? row.id : max),
      0,
    );
    const current = database.sequences[name];
    if (!isNonNegativeInteger(current) || current < highest) {
      database.sequences[name] = highest;
      changed = true;
    }
  }
  return changed;
}
