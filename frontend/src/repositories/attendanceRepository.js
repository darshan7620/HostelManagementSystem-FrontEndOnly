/**
 * Mess-attendance repository helpers.
 *
 * Attendance lists are ordered by date descending, then ID descending, which
 * matches the old API and gives deterministic ties.
 */

import { createRepository } from './baseRepository.js';

/** Maps a stored attendance row to the snake_case shape used by the page. */
export function toAttendanceDto(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    student_id: record.studentId,
    attendance_date: record.attendanceDate,
    meal_type: record.mealType,
    present: record.present,
  };
}

function sortByDateDesc(rows) {
  return rows.sort((left, right) => {
    if (left.attendanceDate === right.attendanceDate) {
      return right.id - left.id;
    }
    return left.attendanceDate < right.attendanceDate ? 1 : -1;
  });
}

export function createAttendanceRepository(draft) {
  const repository = createRepository(draft, 'messAttendance');

  return {
    ...repository,

    list({ studentId = null } = {}) {
      const rows = studentId === null || studentId === undefined
        ? repository.list()
        : repository.filter((record) => record.studentId === studentId);
      return sortByDateDesc(rows);
    },

    findByComposite(studentId, attendanceDate, mealType) {
      return repository.find(
        (record) => record.studentId === studentId
          && record.attendanceDate === attendanceDate
          && record.mealType === mealType,
      );
    },

    toDto(record) {
      return toAttendanceDto(record);
    },
  };
}
