package com.hostel.management.repository;

import com.hostel.management.entity.MessAttendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface MessAttendanceRepository extends JpaRepository<MessAttendance, Integer> {

    List<MessAttendance> findByStudentIdOrderByAttendanceDateDesc(Integer studentId);

    List<MessAttendance> findAllByOrderByAttendanceDateDesc();

    @Query(value = "SELECT COUNT(*) FROM mess_attendance WHERE student_id = :studentId " +
           "AND attendance_date >= :start AND attendance_date <= :end " +
           "AND (present = 1 OR present = TRUE)",
           nativeQuery = true)
    long countMealsAttended(@Param("studentId") Integer studentId,
                            @Param("start") LocalDate start,
                            @Param("end") LocalDate end);
}
