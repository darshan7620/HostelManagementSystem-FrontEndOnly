package com.hostel.management.service;

import com.hostel.management.dto.FeeDtos;
import com.hostel.management.entity.FeeRecord;
import com.hostel.management.entity.FeeStatus;
import com.hostel.management.entity.Payment;
import com.hostel.management.entity.Student;
import com.hostel.management.exception.BadRequestException;
import com.hostel.management.exception.ResourceNotFoundException;
import com.hostel.management.repository.FeeRecordRepository;
import com.hostel.management.repository.PaymentRepository;
import com.hostel.management.repository.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class FeeService {

    private final FeeRecordRepository feeRecordRepository;
    private final PaymentRepository paymentRepository;
    private final StudentRepository studentRepository;
    private final FeeHelperService feeHelperService;

    public FeeService(FeeRecordRepository feeRecordRepository,
                      PaymentRepository paymentRepository,
                      StudentRepository studentRepository,
                      FeeHelperService feeHelperService) {
        this.feeRecordRepository = feeRecordRepository;
        this.paymentRepository = paymentRepository;
        this.studentRepository = studentRepository;
        this.feeHelperService = feeHelperService;
    }

    public List<FeeDtos.FeeResponse> listFees(Integer studentId) {
        List<FeeRecord> fees = studentId != null
                ? feeRecordRepository.findByStudentIdOrderByIdDesc(studentId)
                : feeRecordRepository.findAll().stream()
                    .sorted((a, b) -> b.getId().compareTo(a.getId()))
                    .toList();
        return fees.stream().map(this::toFeeResponse).collect(Collectors.toList());
    }

    public List<FeeDtos.PayableFeeResponse> listPayableFees() {
        return feeRecordRepository
                .findByStatusInOrderByIdDesc(List.of(FeeStatus.pending, FeeStatus.partial))
                .stream()
                .map(fee -> {
                    BigDecimal balance = feeHelperService.feeBalanceDue(fee);
                    if (balance.compareTo(BigDecimal.ZERO) <= 0) return null;
                    FeeDtos.PayableFeeResponse dto = new FeeDtos.PayableFeeResponse();
                    dto.setId(fee.getId());
                    dto.setStudentId(fee.getStudentId());
                    dto.setStudentName(resolveStudentName(fee.getStudentId()));
                    dto.setFeeType(fee.getFeeType());
                    dto.setAmount(fee.getAmount());
                    dto.setAmountPaid(feeHelperService.feePaidTotal(fee.getId()));
                    dto.setBalanceDue(balance);
                    dto.setStatus(fee.getStatus());
                    dto.setDueDate(fee.getDueDate());
                    dto.setMonthYear(fee.getMonthYear());
                    return dto;
                })
                .filter(d -> d != null)
                .collect(Collectors.toList());
    }

    @Transactional
    public FeeDtos.FeeResponse createFee(FeeDtos.FeeCreateRequest request) {
        studentRepository.findById(request.getStudentId())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));

        FeeRecord fee = new FeeRecord();
        fee.setStudentId(request.getStudentId());
        fee.setFeeType(request.getFeeType());
        fee.setAmount(request.getAmount());
        fee.setDueDate(request.getDueDate());
        fee.setMonthYear(request.getMonthYear());
        fee.setStatus(FeeStatus.pending);
        return toFeeResponse(feeRecordRepository.save(fee));
    }

    @Transactional
    public FeeDtos.PaymentResponse recordPayment(FeeDtos.PaymentCreateRequest request) {
        FeeRecord fee = feeRecordRepository.findById(request.getFeeRecordId())
                .orElseThrow(() -> new ResourceNotFoundException("Fee record not found"));

        BigDecimal balance = feeHelperService.feeBalanceDue(fee);
        if (balance.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("This fee is already fully paid");
        }
        if (request.getAmountPaid().compareTo(balance) > 0) {
            throw new BadRequestException("Payment exceeds balance due (₹" + balance + ")");
        }

        Payment payment = new Payment();
        payment.setFeeRecordId(request.getFeeRecordId());
        payment.setAmountPaid(request.getAmountPaid());
        payment.setPaymentDate(request.getPaymentDate());
        payment.setMode(request.getMode() != null ? request.getMode() : "cash");
        payment.setReceiptNo(request.getReceiptNo() != null
                ? request.getReceiptNo()
                : "RCP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());

        paymentRepository.save(payment);

        BigDecimal paidTotal = feeHelperService.feePaidTotal(fee.getId());
        if (paidTotal.compareTo(fee.getAmount()) >= 0) {
            fee.setStatus(FeeStatus.paid);
        } else if (paidTotal.compareTo(BigDecimal.ZERO) > 0) {
            fee.setStatus(FeeStatus.partial);
        } else {
            fee.setStatus(FeeStatus.pending);
        }
        feeRecordRepository.save(fee);

        return toPaymentResponse(payment);
    }

    public List<FeeDtos.PaymentResponse> listPayments() {
        return paymentRepository.findAllByOrderByIdDesc().stream()
                .map(this::toPaymentResponse)
                .collect(Collectors.toList());
    }

    public FeeDtos.PaymentResponse getReceipt(Integer paymentId) {
        Payment payment = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment not found"));
        return toPaymentResponse(payment);
    }

    private FeeDtos.FeeResponse toFeeResponse(FeeRecord fee) {
        BigDecimal paid = feeHelperService.feePaidTotal(fee.getId());
        FeeDtos.FeeResponse dto = new FeeDtos.FeeResponse();
        dto.setId(fee.getId());
        dto.setStudentId(fee.getStudentId());
        dto.setFeeType(fee.getFeeType());
        dto.setAmount(fee.getAmount());
        dto.setDueDate(fee.getDueDate());
        dto.setMonthYear(fee.getMonthYear());
        dto.setStatus(fee.getStatus() != null ? fee.getStatus() : FeeStatus.pending);
        dto.setStudentName(resolveStudentName(fee.getStudentId()));
        dto.setAmountPaid(paid);
        dto.setBalanceDue(feeHelperService.feeBalanceDue(fee));
        return dto;
    }

    private FeeDtos.PaymentResponse toPaymentResponse(Payment payment) {
        FeeDtos.PaymentResponse dto = new FeeDtos.PaymentResponse();
        dto.setId(payment.getId());
        dto.setFeeRecordId(payment.getFeeRecordId());
        dto.setAmountPaid(payment.getAmountPaid());
        dto.setPaymentDate(payment.getPaymentDate());
        dto.setMode(payment.getMode());
        dto.setReceiptNo(payment.getReceiptNo());
        return dto;
    }

    private String resolveStudentName(Integer studentId) {
        return studentRepository.findById(studentId)
                .map(Student::getFullName)
                .orElse(null);
    }
}
