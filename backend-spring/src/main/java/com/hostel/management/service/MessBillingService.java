package com.hostel.management.service;

import com.hostel.management.dto.MessBillResponse;
import com.hostel.management.entity.FeeRecord;
import com.hostel.management.entity.FeeStatus;
import com.hostel.management.entity.FeeType;
import com.hostel.management.entity.MealPlan;
import com.hostel.management.exception.BadRequestException;
import com.hostel.management.repository.FeeRecordRepository;
import com.hostel.management.repository.MealPlanRepository;
import com.hostel.management.repository.MessAttendanceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;

@Service
public class MessBillingService {

    private final MessAttendanceRepository attendanceRepository;
    private final MealPlanRepository mealPlanRepository;
    private final FeeRecordRepository feeRecordRepository;

    public MessBillingService(MessAttendanceRepository attendanceRepository,
                              MealPlanRepository mealPlanRepository,
                              FeeRecordRepository feeRecordRepository) {
        this.attendanceRepository = attendanceRepository;
        this.mealPlanRepository = mealPlanRepository;
        this.feeRecordRepository = feeRecordRepository;
    }

    public MessBillResponse calculateMessBill(Integer studentId, String monthYear) {
        YearMonth ym = parseMonthYear(monthYear);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        long mealsAttended = attendanceRepository.countMealsAttended(studentId, start, end);
        BigDecimal perMealRate = mealPlanRepository.findAll().stream()
                .findFirst()
                .map(MealPlan::getPerMealRate)
                .filter(r -> r != null)
                .orElse(new BigDecimal("50"));

        BigDecimal totalAmount = perMealRate.multiply(BigDecimal.valueOf(mealsAttended));

        MessBillResponse bill = new MessBillResponse();
        bill.setStudentId(studentId);
        bill.setMonthYear(monthYear);
        bill.setMealsAttended(mealsAttended);
        bill.setPerMealRate(perMealRate);
        bill.setTotalAmount(totalAmount);
        return bill;
    }

    @Transactional
    public FeeRecord createMessFeeRecord(Integer studentId, String monthYear) {
        MessBillResponse bill = calculateMessBill(studentId, monthYear);
        BigDecimal totalAmount = bill.getTotalAmount();

        return feeRecordRepository
                .findByStudentIdAndFeeTypeAndMonthYear(studentId, FeeType.mess, monthYear)
                .map(existing -> {
                    existing.setAmount(totalAmount);
                    return feeRecordRepository.save(existing);
                })
                .orElseGet(() -> {
                    FeeRecord fee = new FeeRecord();
                    fee.setStudentId(studentId);
                    fee.setFeeType(FeeType.mess);
                    fee.setAmount(totalAmount);
                    fee.setMonthYear(monthYear);
                    fee.setStatus(FeeStatus.pending);
                    return feeRecordRepository.save(fee);
                });
    }

    private YearMonth parseMonthYear(String monthYear) {
        try {
            return YearMonth.parse(monthYear.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("Invalid month format. Use YYYY-MM (e.g. 2026-05)");
        }
    }
}
