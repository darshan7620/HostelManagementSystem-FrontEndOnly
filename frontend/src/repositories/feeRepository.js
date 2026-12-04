/**
 * Fee-record repository helpers.
 *
 * The mess service uses `findByStudentTypeMonth` to keep generation idempotent;
 * the fee page uses the newest-first listing and the DTO mappers below.
 */

import { createRepository } from './baseRepository.js';
import { isFiniteNumber, roundMoney } from '../domain/money.js';

function paidOrZero(amountPaid) {
  return isFiniteNumber(amountPaid) ? roundMoney(amountPaid) : 0;
}

/**
 * Maps a stored fee plus its related payment total to the snake_case shape the
 * existing Spring DTOs exposed. `status` stays the persisted value, which the
 * payment service keeps in sync.
 */
export function toFeeDto(record, { studentName = null, amountPaid = 0 } = {}) {
  if (!record) {
    return null;
  }
  const amount = roundMoney(record.amount);
  const paid = paidOrZero(amountPaid);
  return {
    id: record.id,
    student_id: record.studentId,
    fee_type: record.feeType,
    amount,
    due_date: record.dueDate ?? null,
    month_year: record.monthYear ?? null,
    status: record.status ?? 'pending',
    student_name: studentName,
    amount_paid: paid,
    balance_due: roundMoney(Math.max(amount - paid, 0)),
  };
}

/** Payable fees use the same field set in the previous API. */
export function toPayableFeeDto(record, context) {
  return toFeeDto(record, context);
}

export function createFeeRepository(draft) {
  const repository = createRepository(draft, 'feeRecords');

  return {
    ...repository,

    /** Newest records first, matching `findByStudentIdOrderByIdDesc`. */
    list() {
      return repository.list().sort((left, right) => right.id - left.id);
    },

    listByStudent(studentId) {
      return repository
        .filter((record) => record.studentId === studentId)
        .sort((left, right) => right.id - left.id);
    },

    findByStudentTypeMonth(studentId, feeType, monthYear) {
      return repository.find(
        (record) => record.studentId === studentId
          && record.feeType === feeType
          && record.monthYear === monthYear,
      );
    },

    toDto(record, context) {
      return toFeeDto(record, context);
    },
  };
}
