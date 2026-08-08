package com.hostel.management.controller;

import com.hostel.management.entity.*;
import com.hostel.management.repository.*;
import com.hostel.management.service.FeeHelperService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final StudentRepository studentRepository;
    private final RoomRepository roomRepository;
    private final RoomAllocationRepository allocationRepository;
    private final FeeRecordRepository feeRecordRepository;
    private final PaymentRepository paymentRepository;
    private final FeeHelperService feeHelperService;

    public ReportController(StudentRepository studentRepository,
                            RoomRepository roomRepository,
                            RoomAllocationRepository allocationRepository,
                            FeeRecordRepository feeRecordRepository,
                            PaymentRepository paymentRepository,
                            FeeHelperService feeHelperService) {
        this.studentRepository = studentRepository;
        this.roomRepository = roomRepository;
        this.allocationRepository = allocationRepository;
        this.feeRecordRepository = feeRecordRepository;
        this.paymentRepository = paymentRepository;
        this.feeHelperService = feeHelperService;
    }

    @GetMapping("/students")
    public Map<String, Object> students() {
        List<Map<String, Object>> list = new ArrayList<>();
        for (Student s : studentRepository.findAll()) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", s.getId());
            item.put("roll_no", s.getRollNo());
            item.put("full_name", s.getFullName());
            item.put("course", s.getCourse());
            list.add(item);
        }
        Map<String, Object> report = new HashMap<>();
        report.put("total_students", studentRepository.count());
        report.put("students", list);
        return report;
    }

    @GetMapping("/occupancy")
    public Map<String, Object> occupancy() {
        Map<String, Object> report = new HashMap<>();
        report.put("total_rooms", roomRepository.count());
        report.put("occupied_rooms", roomRepository.findByStatusOrderByRoomNoAsc(RoomStatus.occupied).size());
        report.put("available_rooms", roomRepository.findByStatusOrderByRoomNoAsc(RoomStatus.available).size());
        report.put("active_allocations", allocationRepository.count());
        return report;
    }

    @GetMapping("/payments")
    public Map<String, Object> payments() {
        int pendingCount = 0;
        int paidCount = 0;
        int partialCount = 0;
        BigDecimal pendingAmount = BigDecimal.ZERO;
        BigDecimal paidFeesAmount = BigDecimal.ZERO;
        BigDecimal totalBilled = BigDecimal.ZERO;

        for (FeeRecord fee : feeRecordRepository.findAll()) {
            totalBilled = totalBilled.add(fee.getAmount());
            BigDecimal balance = feeHelperService.feeBalanceDue(fee);
            FeeStatus status = fee.getStatus() != null ? fee.getStatus() : FeeStatus.pending;

            if (status == FeeStatus.paid) {
                paidCount++;
                paidFeesAmount = paidFeesAmount.add(fee.getAmount());
            } else if (status == FeeStatus.partial) {
                partialCount++;
                pendingAmount = pendingAmount.add(balance);
                paidFeesAmount = paidFeesAmount.add(feeHelperService.feePaidTotal(fee.getId()));
            } else {
                pendingCount++;
                pendingAmount = pendingAmount.add(balance);
            }
        }

        BigDecimal totalCollected = paymentRepository.sumAllPaid();

        List<Payment> recent = paymentRepository.findAllByOrderByIdDesc().stream().limit(10).toList();
        List<Map<String, Object>> recentPayments = new ArrayList<>();
        for (Payment p : recent) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", p.getId());
            item.put("receipt_no", p.getReceiptNo());
            item.put("amount_paid", p.getAmountPaid());
            item.put("payment_date", p.getPaymentDate().toString());
            item.put("mode", p.getMode());
            recentPayments.add(item);
        }

        Map<String, Object> report = new HashMap<>();
        report.put("pending_fees", pendingCount);
        report.put("paid_fees", paidCount);
        report.put("partial_fees", partialCount);
        report.put("pending_amount", pendingAmount);
        report.put("paid_amount", totalCollected);
        report.put("paid_fees_amount", paidFeesAmount);
        report.put("total_billed", totalBilled);
        report.put("total_collected", totalCollected);
        report.put("recent_payments", recentPayments);
        return report;
    }
}
