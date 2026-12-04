/** Public entry point for service-layer code. */
export {
  signup,
  login,
  logout,
  getCurrentReceptionist,
  restoreSession,
  normalizeSignupPayload,
  readNotice,
  clearNotice,
} from './authService.js';

export {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
} from './studentService.js';

export {
  listRooms,
  listAvailableRooms,
  createRoom,
} from './roomService.js';

export {
  assignRoom,
  listAllocations,
} from './allocationService.js';

export {
  listMealPlans,
  recordAttendance,
  listAttendance,
  calculateBill,
  generateMessFee,
} from './messService.js';

export {
  createFee,
  listFees,
  listPayableFees,
  recordPayment,
  listPayments,
  getReceipt,
} from './feeService.js';

export {
  getStudentReport,
  getOccupancyReport,
  getPaymentReport,
} from './reportService.js';

export {
  SESSION_VERSION,
  SESSION_EXPIRED_MESSAGE,
  LEGACY_SESSION_MESSAGE,
  isValidSession,
  isLegacyJwtSession,
  loadSession,
  readSession,
  createSession,
  clearSession,
  updateSessionProfile,
  setNotice,
  readNotice as readSessionNotice,
  clearNotice as clearSessionNotice,
} from './sessionService.js';
