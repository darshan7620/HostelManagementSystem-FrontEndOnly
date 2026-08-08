package com.hostel.management.service;

import com.hostel.management.entity.FeeRecord;
import com.hostel.management.repository.PaymentRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
public class FeeHelperService {

    private final PaymentRepository paymentRepository;

    public FeeHelperService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    public BigDecimal feePaidTotal(Integer feeId) {
        return paymentRepository.sumPaidByFeeId(feeId);
    }

    public BigDecimal feeBalanceDue(FeeRecord fee) {
        BigDecimal paid = feePaidTotal(fee.getId());
        BigDecimal balance = fee.getAmount().subtract(paid);
        return balance.max(BigDecimal.ZERO);
    }
}
