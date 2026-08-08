package com.hostel.management.repository;

import com.hostel.management.entity.FeeRecord;
import com.hostel.management.entity.FeeStatus;
import com.hostel.management.entity.FeeType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FeeRecordRepository extends JpaRepository<FeeRecord, Integer> {

    List<FeeRecord> findByStudentIdOrderByIdDesc(Integer studentId);

    List<FeeRecord> findByStatusInOrderByIdDesc(List<FeeStatus> statuses);

    Optional<FeeRecord> findByStudentIdAndFeeTypeAndMonthYear(
            Integer studentId, FeeType feeType, String monthYear);
}
