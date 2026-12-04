/**
 * Shared constants for the browser-only Hostel Management System.
 *
 * Values mirror the existing Spring Boot / MySQL definitions so that the
 * local-storage layer can reproduce the same business behaviour.
 */

export const APP_NAME = 'Hostel Management System';

/** Version of the local-storage document shape. */
export const SCHEMA_VERSION = 1;

/** Version of the bundled seed content. */
export const SEED_VERSION = 1;

/** Session lifetime mirrors the previous JWT expiration (24 hours). */
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/** Collections stored inside the single local database document. */
export const COLLECTIONS = Object.freeze([
  'receptionists',
  'students',
  'rooms',
  'roomAllocations',
  'mealPlans',
  'messAttendance',
  'feeRecords',
  'payments',
]);

export const FEE_STATUS = Object.freeze({
  PENDING: 'pending',
  PAID: 'paid',
  PARTIAL: 'partial',
});

export const FEE_STATUSES = Object.freeze(Object.values(FEE_STATUS));

export const FEE_TYPE = Object.freeze({
  HOSTEL: 'hostel',
  MESS: 'mess',
  OTHER: 'other',
});

export const FEE_TYPES = Object.freeze(Object.values(FEE_TYPE));

export const MEAL_TYPE = Object.freeze({
  BREAKFAST: 'breakfast',
  LUNCH: 'lunch',
  DINNER: 'dinner',
});

export const MEAL_TYPES = Object.freeze(Object.values(MEAL_TYPE));

export const ROOM_STATUS = Object.freeze({
  AVAILABLE: 'available',
  OCCUPIED: 'occupied',
  MAINTENANCE: 'maintenance',
});

export const ROOM_STATUSES = Object.freeze(Object.values(ROOM_STATUS));

export const DEFAULT_ROOM_CAPACITY = 2;
export const DEFAULT_MEAL_RATE = 50;
/** Modes offered by the existing payment form; no gateway is involved. */
export const PAYMENT_MODES = Object.freeze(['cash', 'upi', 'card', 'bank']);
export const DEFAULT_PAYMENT_MODE = 'cash';
export const MONEY_DECIMALS = 2;

/** Field limits mirror the existing SQL column widths and DTO validation. */
export const LIMITS = Object.freeze({
  receptionistFullName: 100,
  receptionistEmail: 100,
  receptionistUsernameMin: 3,
  receptionistUsername: 50,
  receptionistPasswordMin: 6,
  receptionistPasswordMax: 100,
  phone: 15,
  studentRollNo: 20,
  studentFullName: 100,
  studentEmail: 100,
  studentCourse: 50,
  roomNo: 10,
  roomBlock: 20,
  mealPlanName: 50,
  paymentMode: 30,
  receiptNo: 30,
});
