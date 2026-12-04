/**
 * Payment repository helpers.
 *
 * Payments are append-only in the current application: there is no delete,
 * refund or edit workflow. Reads are newest first, mirroring the previous
 * `findAllByOrderByIdDesc` and `sumPaidByFeeId` queries.
 */

import { createRepository } from './baseRepository.js';
import { sumMoney } from '../domain/money.js';
import { normalizeKey } from '../domain/validators.js';

/** Maps a stored payment to the snake_case shape used by the page. */
export function toPaymentDto(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    fee_record_id: record.feeRecordId,
    amount_paid: record.amountPaid,
    payment_date: record.paymentDate,
    mode: record.mode,
    receipt_no: record.receiptNo,
  };
}

export function createPaymentRepository(draft) {
  const repository = createRepository(draft, 'payments');

  return {
    ...repository,

    /** Newest payments first, matching `findAllByOrderByIdDesc`. */
    list() {
      return repository.list().sort((left, right) => right.id - left.id);
    },

    listByFee(feeRecordId) {
      return repository
        .filter((record) => record.feeRecordId === feeRecordId)
        .sort((left, right) => right.id - left.id);
    },

    sumPaidByFee(feeRecordId) {
      return sumMoney(
        repository
          .filter((record) => record.feeRecordId === feeRecordId)
          .map((record) => record.amountPaid),
      );
    },

    findByReceiptNo(receiptNo) {
      const key = normalizeKey(receiptNo);
      if (!key) {
        return null;
      }
      return repository.find((record) => normalizeKey(record.receiptNo) === key);
    },

    toDto(record) {
      return toPaymentDto(record);
    },
  };
}
