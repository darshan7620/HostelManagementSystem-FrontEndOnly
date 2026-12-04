/**
 * Public entry point for the repository layer. Domain repositories added in
 * later phases will build on `createRepository`.
 */
export { createRepository } from './baseRepository.js';
export {
  createReceptionistRepository,
  toReceptionistProfile,
} from './receptionistRepository.js';
export {
  createStudentRepository,
  toStudentDto,
} from './studentRepository.js';
export {
  createRoomRepository,
  toRoomDto,
} from './roomRepository.js';
export {
  createAllocationRepository,
  toAllocationDto,
} from './allocationRepository.js';
export {
  createMealPlanRepository,
  toMealPlanDto,
} from './mealPlanRepository.js';
export {
  createAttendanceRepository,
  toAttendanceDto,
} from './attendanceRepository.js';
export {
  createFeeRepository,
  toFeeDto,
  toPayableFeeDto,
} from './feeRepository.js';
export {
  createPaymentRepository,
  toPaymentDto,
} from './paymentRepository.js';
