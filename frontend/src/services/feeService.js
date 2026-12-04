/**
 * Local Fee and Payment service.
 *
 * Mirrors `FeeController` / `FeeService` / `FeeHelperService` after migration:
 *  - fee creation with student, type, amount, due-date and month validation
 *  - newest-first fee listing with resolved student name, paid total and balance
 *  - payable listing for pending/partial fees that still have a balance
 *  - payment recording with balance, overpayment, mode, date and receipt checks
 *  - fee status recalculation (`pending` / `partial` / `paid`)
 *  - payment listing and single-receipt lookup
 *
 * Everything is a local record. No payment gateway or external API is used.
 */

import {
  DEFAULT_PAYMENT_MODE,
  FEE_STATUS,
  FEE_TYPES,
  LIMITS,
  PAYMENT_MODES,
} from '../domain/constants.js';
import { AppError, ERROR_CODES } from '../domain/errors.js';
import { isValidISODate, isValidMonth } from '../domain/dates.js';
import { isFiniteNumber, isPositiveMoney, roundMoney } from '../domain/money.js';
import { isOneOf, isPositiveInteger } from '../domain/validators.js';
import { bootstrapDatabase, transaction } from '../storage/database.js';
import {
  createFeeRepository,
  toFeeDto,
} from '../repositories/feeRepository.js';
import {
  createPaymentRepository,
  toPaymentDto,
} from '../repositories/paymentRepository.js';
import { createStudentRepository } from '../repositories/studentRepository.js';

const STUDENT_NOT_FOUND = 'Student not found';
const FEE_NOT_FOUND = 'Fee record not found';
const PAYMENT_NOT_FOUND = 'Payment not found';
const ALREADY_PAID = 'This fee is already fully paid';
const DUPLICATE_RECEIPT = 'Receipt number already exists';
const RECEIPT_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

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

function normalizePositiveMoney(value, field, label) {
  if (
    value === null
    || value === undefined
    || (typeof value === 'string' && value.trim() === '')
  ) {
    throw validationError(field, `${label} is required`);
  }
  const numeric = typeof value === 'string' ? Number(value) : value;
  if (!isFiniteNumber(numeric) || !isPositiveMoney(numeric)) {
    throw validationError(field, `${label} must be a positive amount`);
  }
  return roundMoney(numeric);
}

function normalizeFeeType(selection) {
  const value = trimmedString(selection.value).toLowerCase();
  if (!value) {
    throw validationError('fee_type', 'Fee type is required');
  }
  if (!isOneOf(value, FEE_TYPES)) {
    throw validationError('fee_type', `Fee type must be one of: ${FEE_TYPES.join(', ')}`);
  }
  return value;
}

function normalizeOptionalDate(selection, field, label) {
  if (!selection.provided || selection.value === null || selection.value === undefined) {
    return null;
  }
  const text = trimmedString(selection.value);
  if (!text) {
    return null;
  }
  if (!isValidISODate(text)) {
    throw validationError(field, `${label} must be a valid date (YYYY-MM-DD)`);
  }
  return text;
}

function normalizeOptionalMonth(selection) {
  if (!selection.provided || selection.value === null || selection.value === undefined) {
    return null;
  }
  const text = trimmedString(selection.value);
  if (!text) {
    return null;
  }
  if (!isValidMonth(text)) {
    throw validationError('month_year', 'Month must be a valid month (YYYY-MM)');
  }
  return text;
}

function normalizePaymentDate(selection) {
  const text = trimmedString(selection.value);
  if (!text) {
    throw validationError('payment_date', 'Payment date is required');
  }
  if (!isValidISODate(text)) {
    throw validationError(
      'payment_date',
      'Payment date must be a valid date (YYYY-MM-DD)',
    );
  }
  return text;
}

function normalizeMode(selection) {
  if (!selection.provided || selection.value === null || selection.value === undefined) {
    return DEFAULT_PAYMENT_MODE;
  }
  const value = trimmedString(selection.value).toLowerCase();
  if (!value) {
    return DEFAULT_PAYMENT_MODE;
  }
  if (!isOneOf(value, PAYMENT_MODES)) {
    throw validationError('mode', `Mode must be one of: ${PAYMENT_MODES.join(', ')}`);
  }
  return value;
}

function normalizeOptionalReceipt(selection) {
  if (!selection.provided || selection.value === null || selection.value === undefined) {
    return null;
  }
  const text = trimmedString(selection.value);
  if (!text) {
    return null;
  }
  if (text.length > LIMITS.receiptNo) {
    throw validationError(
      'receipt_no',
      `Receipt number must be at most ${LIMITS.receiptNo} characters`,
    );
  }
  return text;
}

function randomToken() {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  }
  let token = '';
  for (let index = 0; index < 8; index += 1) {
    token += RECEIPT_ALPHABET[Math.floor(Math.random() * RECEIPT_ALPHABET.length)];
  }
  return token;
}

/** Generates a unique `RCP-XXXXXXXX` receipt number, like the old service. */
function generateReceiptNo(repository) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `RCP-${randomToken()}`;
    if (!repository.findByReceiptNo(candidate)) {
      return candidate;
    }
  }
  let counter = repository.count() + 1;
  while (repository.findByReceiptNo(`RCP-${String(counter).padStart(8, '0')}`)) {
    counter += 1;
  }
  return `RCP-${String(counter).padStart(8, '0')}`;
}

function statusFor(amount, amountPaid) {
  const total = roundMoney(amount);
  const paid = roundMoney(amountPaid);
  if (paid >= total) {
    return FEE_STATUS.PAID;
  }
  if (paid > 0) {
    return FEE_STATUS.PARTIAL;
  }
  return FEE_STATUS.PENDING;
}

function mapFee(database, record) {
  const student = createStudentRepository(database).findById(record.studentId);
  const amountPaid = createPaymentRepository(database).sumPaidByFee(record.id);
  return toFeeDto(record, {
    studentName: student ? student.fullName : null,
    amountPaid,
  });
}

/** All fees, newest ID first, optionally filtered by student. */
export function listFees({ studentId = null, ...options } = {}) {
  const filterId = normalizeOptionalStudentId(studentId);
  const database = ensureDatabase(options);
  const repository = createFeeRepository(database);
  const rows = filterId === null ? repository.list() : repository.listByStudent(filterId);
  return rows.map((record) => mapFee(database, record));
}

/** Pending/partial fees with a positive balance, newest ID first. */
export function listPayableFees(options = {}) {
  const database = ensureDatabase(options);
  const feeRepository = createFeeRepository(database);
  const paymentRepository = createPaymentRepository(database);
  const students = createStudentRepository(database);

  return feeRepository
    .list()
    .filter(
      (record) => record.status === FEE_STATUS.PENDING
        || record.status === FEE_STATUS.PARTIAL,
    )
    .map((record) => {
      const student = students.findById(record.studentId);
      return toFeeDto(record, {
        studentName: student ? student.fullName : null,
        amountPaid: paymentRepository.sumPaidByFee(record.id),
      });
    })
    .filter((dto) => dto.balance_due > 0);
}

/** Creates a fee after reference and money validation, always `pending`. */
export function createFee(payload = {}, options = {}) {
  const studentId = normalizeRequiredId(
    pick(payload, 'student_id', 'studentId').value,
    'student_id',
    'Student ID',
  );
  const feeType = normalizeFeeType(pick(payload, 'fee_type', 'feeType'));
  const amount = normalizePositiveMoney(pick(payload, 'amount').value, 'amount', 'Amount');
  const dueDate = normalizeOptionalDate(
    pick(payload, 'due_date', 'dueDate'),
    'due_date',
    'Due date',
  );
  const monthYear = normalizeOptionalMonth(pick(payload, 'month_year', 'monthYear'));

  ensureDatabase(options);

  const inserted = transaction((draft, context) => {
    const students = createStudentRepository(draft);
    if (!students.findById(studentId)) {
      throw new AppError(ERROR_CODES.NOT_FOUND, STUDENT_NOT_FOUND);
    }

    const fee = createFeeRepository(draft).insert({
      studentId,
      feeType,
      amount,
      dueDate,
      monthYear,
      status: FEE_STATUS.PENDING,
      createdAt: context.now,
      updatedAt: context.now,
    });
    return { fee, studentName: students.findById(studentId).fullName };
  }, databaseOptions(options));

  return toFeeDto(inserted.fee, {
    studentName: inserted.studentName,
    amountPaid: 0,
  });
}

/**
 * Records a payment against an existing fee.
 *
 * Rules preserved from the previous service:
 *  - the fee must exist and still have a positive balance;
 *  - amount must be finite, positive and no greater than the balance;
 *  - payment date must be valid; mode defaults to `cash`;
 *  - receipts are unique (`RCP-XXXXXXXX` when not supplied);
 *  - the fee status is recalculated as pending/partial/paid.
 */
export function recordPayment(payload = {}, options = {}) {
  const feeRecordId = normalizeRequiredId(
    pick(payload, 'fee_record_id', 'feeRecordId').value,
    'fee_record_id',
    'Fee record ID',
  );
  const amountPaid = normalizePositiveMoney(
    pick(payload, 'amount_paid', 'amountPaid').value,
    'amount_paid',
    'Amount paid',
  );
  const paymentDate = normalizePaymentDate(pick(payload, 'payment_date', 'paymentDate'));
  const mode = normalizeMode(pick(payload, 'mode'));
  const requestedReceipt = normalizeOptionalReceipt(pick(payload, 'receipt_no', 'receiptNo'));

  ensureDatabase(options);

  const inserted = transaction((draft, context) => {
    const fees = createFeeRepository(draft);
    const fee = fees.findById(feeRecordId);
    if (!fee) {
      throw new AppError(ERROR_CODES.NOT_FOUND, FEE_NOT_FOUND);
    }

    const payments = createPaymentRepository(draft);
    const paidBefore = payments.sumPaidByFee(fee.id);
    const balance = roundMoney(Math.max(roundMoney(fee.amount) - paidBefore, 0));

    if (balance <= 0) {
      throw validationError('amount_paid', ALREADY_PAID);
    }
    if (amountPaid > balance) {
      throw validationError('amount_paid', `Payment exceeds balance due (₹${balance})`);
    }

    let receiptNo = requestedReceipt;
    if (receiptNo) {
      if (payments.findByReceiptNo(receiptNo)) {
        throw conflictError('receipt_no', DUPLICATE_RECEIPT);
      }
    } else {
      receiptNo = generateReceiptNo(payments);
    }

    const payment = payments.insert({
      feeRecordId: fee.id,
      amountPaid,
      paymentDate,
      mode,
      receiptNo,
      createdAt: context.now,
    });

    const paidAfter = payments.sumPaidByFee(fee.id);
    fees.update(fee.id, {
      status: statusFor(fee.amount, paidAfter),
      updatedAt: context.now,
    });

    return payment;
  }, databaseOptions(options));

  return toPaymentDto(inserted);
}

/** All payments, newest ID first. */
export function listPayments(options = {}) {
  const database = ensureDatabase(options);
  return createPaymentRepository(database).list().map(toPaymentDto);
}

/** Returns one payment (receipt) or throws `NOT_FOUND` ("Payment not found"). */
export function getReceipt(paymentId, options = {}) {
  const normalized = normalizeRequiredId(paymentId, 'payment_id', 'Payment ID');
  const database = ensureDatabase(options);
  const payment = createPaymentRepository(database).findById(normalized);
  if (!payment) {
    throw new AppError(ERROR_CODES.NOT_FOUND, PAYMENT_NOT_FOUND);
  }
  return toPaymentDto(payment);
}
