package com.hostel.management.controller;

import com.hostel.management.dto.MessAttendanceRequest;
import com.hostel.management.dto.MessBillResponse;
import com.hostel.management.entity.FeeRecord;
import com.hostel.management.entity.MealPlan;
import com.hostel.management.entity.MessAttendance;
import com.hostel.management.repository.MealPlanRepository;
import com.hostel.management.repository.MessAttendanceRepository;
import com.hostel.management.service.MessBillingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/mess")
public class MessController {

    private final MealPlanRepository mealPlanRepository;
    private final MessAttendanceRepository attendanceRepository;
    private final MessBillingService messBillingService;

    public MessController(MealPlanRepository mealPlanRepository,
                          MessAttendanceRepository attendanceRepository,
                          MessBillingService messBillingService) {
        this.mealPlanRepository = mealPlanRepository;
        this.attendanceRepository = attendanceRepository;
        this.messBillingService = messBillingService;
    }

    @GetMapping("/plans")
    public List<MealPlan> plans() {
        return mealPlanRepository.findAll();
    }

    @PostMapping("/attendance")
    @ResponseStatus(HttpStatus.CREATED)
    public MessAttendance recordAttendance(@Valid @RequestBody MessAttendanceRequest request) {
        MessAttendance attendance = new MessAttendance();
        attendance.setStudentId(request.getStudentId());
        attendance.setAttendanceDate(request.getAttendanceDate());
        attendance.setMealType(request.getMealType());
        attendance.setPresent(request.getPresent() != null ? request.getPresent() : true);
        return attendanceRepository.save(attendance);
    }

    @GetMapping("/attendance")
    public List<MessAttendance> listAttendance(@RequestParam(required = false) Integer studentId) {
        if (studentId != null) {
            return attendanceRepository.findByStudentIdOrderByAttendanceDateDesc(studentId);
        }
        return attendanceRepository.findAllByOrderByAttendanceDateDesc();
    }

    @GetMapping("/bill/{studentId}/{monthYear}")
    public MessBillResponse bill(@PathVariable Integer studentId,
                                 @PathVariable String monthYear) {
        return messBillingService.calculateMessBill(studentId, monthYear);
    }

    @PostMapping("/bill/{studentId}/{monthYear}/generate")
    public Map<String, Object> generateFee(@PathVariable Integer studentId,
                                             @PathVariable String monthYear) {
        FeeRecord fee = messBillingService.createMessFeeRecord(studentId, monthYear);
        Map<String, Object> response = new HashMap<>();
        response.put("fee_record_id", fee.getId());
        response.put("amount", fee.getAmount());
        response.put("status", fee.getStatus());
        return response;
    }
}
