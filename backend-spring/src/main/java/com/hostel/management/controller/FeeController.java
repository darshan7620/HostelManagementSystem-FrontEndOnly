package com.hostel.management.controller;

import com.hostel.management.dto.FeeDtos;
import com.hostel.management.service.FeeService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/fees")
public class FeeController {

    private final FeeService feeService;

    public FeeController(FeeService feeService) {
        this.feeService = feeService;
    }

    @GetMapping("/payable")
    public List<FeeDtos.PayableFeeResponse> payable() {
        return feeService.listPayableFees();
    }

    @GetMapping
    public List<FeeDtos.FeeResponse> list(@RequestParam(required = false) Integer studentId) {
        return feeService.listFees(studentId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FeeDtos.FeeResponse create(@RequestBody FeeDtos.FeeCreateRequest request) {
        return feeService.createFee(request);
    }

    @PostMapping("/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public FeeDtos.PaymentResponse recordPayment(@RequestBody FeeDtos.PaymentCreateRequest request) {
        return feeService.recordPayment(request);
    }

    @GetMapping("/payments")
    public List<FeeDtos.PaymentResponse> payments() {
        return feeService.listPayments();
    }

    @GetMapping("/receipts/{paymentId}")
    public FeeDtos.PaymentResponse receipt(@PathVariable Integer paymentId) {
        return feeService.getReceipt(paymentId);
    }
}
