/**
 * Local Reports service.
 *
 * Reproduces the three existing report endpoints from the local database:
 *  - student report: total count plus id/roll/name/course in ID order
 *  - occupancy report: room totals and active-allocation count using the
 *    shared active-allocation rule and remaining capacity
 *  - payment report: fee status counts, billed/pending/collected totals and
 *    the ten newest payments
 *
 * No new report types or backend calls are introduced.
 */

import { FEE_STATUS, ROOM_STATUS } from '../domain/constants.js';
import { isActiveAllocationOn, toLocalISODate } from '../domain/dates.js';
import { roundMoney, sumMoney } from '../domain/money.js';
import { bootstrapDatabase } from '../storage/database.js';
import { createAllocationRepository } from '../repositories/allocationRepository.js';
import { createFeeRepository } from '../repositories/feeRepository.js';
import {
  createPaymentRepository,
  toPaymentDto,
} from '../repositories/paymentRepository.js';
import { createRoomRepository } from '../repositories/roomRepository.js';
import { createStudentRepository } from '../repositories/studentRepository.js';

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

/** Every student with total count, in ascending ID order. */
export function getStudentReport(options = {}) {
  const database = ensureDatabase(options);
  const students = createStudentRepository(database)
    .list()
    .map((student) => ({
      id: student.id,
      roll_no: student.rollNo,
      full_name: student.fullName,
      course: student.course ?? null,
    }));

  return {
    total_students: students.length,
    students,
  };
}

/**
 * Room occupancy. A room counts as available only when it is marked
 * `available` and its active allocations are below capacity.
 */
export function getOccupancyReport(options = {}) {
  const database = ensureDatabase(options);
  const today = options.today || toLocalISODate();
  const rooms = createRoomRepository(database).list();

  const activeAllocations = createAllocationRepository(database, { today })
    .list()
    .filter((record) => isActiveAllocationOn(record, today));
  const activeByRoom = new Map();
  activeAllocations.forEach((record) => {
    activeByRoom.set(record.roomId, (activeByRoom.get(record.roomId) || 0) + 1);
  });

  const occupiedRooms = rooms.filter(
    (room) => room.status === ROOM_STATUS.OCCUPIED,
  ).length;
  const availableRooms = rooms.filter(
    (room) => room.status === ROOM_STATUS.AVAILABLE
      && (activeByRoom.get(room.id) || 0) < room.capacity,
  ).length;

  return {
    total_rooms: rooms.length,
    occupied_rooms: occupiedRooms,
    available_rooms: availableRooms,
    active_allocations: activeAllocations.length,
  };
}

/** Fee/payment summary, preserving the previous report fields. */
export function getPaymentReport(options = {}) {
  const database = ensureDatabase(options);
  const fees = createFeeRepository(database).list();
  const payments = createPaymentRepository(database);

  let pendingFees = 0;
  let paidFees = 0;
  let partialFees = 0;
  let pendingAmount = 0;
  let paidFeesAmount = 0;
  let totalBilled = 0;

  fees.forEach((fee) => {
    const amount = roundMoney(fee.amount);
    const paid = payments.sumPaidByFee(fee.id);
    const balance = roundMoney(Math.max(amount - paid, 0));
    const status = fee.status ?? FEE_STATUS.PENDING;

    totalBilled = roundMoney(totalBilled + amount);

    if (status === FEE_STATUS.PAID) {
      paidFees += 1;
      paidFeesAmount = roundMoney(paidFeesAmount + amount);
    } else if (status === FEE_STATUS.PARTIAL) {
      partialFees += 1;
      pendingAmount = roundMoney(pendingAmount + balance);
      paidFeesAmount = roundMoney(paidFeesAmount + paid);
    } else {
      pendingFees += 1;
      pendingAmount = roundMoney(pendingAmount + balance);
    }
  });

  const paymentRows = payments.list();
  const totalCollected = sumMoney(paymentRows.map((payment) => payment.amountPaid));
  const recentPayments = paymentRows.slice(0, 10).map((payment) => {
    const dto = toPaymentDto(payment);
    return {
      id: dto.id,
      receipt_no: dto.receipt_no,
      amount_paid: dto.amount_paid,
      payment_date: dto.payment_date,
      mode: dto.mode,
    };
  });

  return {
    pending_fees: pendingFees,
    paid_fees: paidFees,
    partial_fees: partialFees,
    pending_amount: pendingAmount,
    paid_amount: totalCollected,
    paid_fees_amount: paidFeesAmount,
    total_billed: totalBilled,
    total_collected: totalCollected,
    recent_payments: recentPayments,
  };
}
