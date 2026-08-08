package com.hostel.management.dto;

import com.hostel.management.entity.FeeStatus;
import com.hostel.management.entity.FeeType;

import java.math.BigDecimal;
import java.time.LocalDate;

public final class FeeDtos {

    private FeeDtos() {}

    public static class FeeCreateRequest {
        private Integer studentId;
        private FeeType feeType;
        private BigDecimal amount;
        private LocalDate dueDate;
        private String monthYear;

        public Integer getStudentId() { return studentId; }
        public void setStudentId(Integer studentId) { this.studentId = studentId; }
        public FeeType getFeeType() { return feeType; }
        public void setFeeType(FeeType feeType) { this.feeType = feeType; }
        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public LocalDate getDueDate() { return dueDate; }
        public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
        public String getMonthYear() { return monthYear; }
        public void setMonthYear(String monthYear) { this.monthYear = monthYear; }
    }

    public static class FeeResponse {
        private Integer id;
        private Integer studentId;
        private FeeType feeType;
        private BigDecimal amount;
        private LocalDate dueDate;
        private String monthYear;
        private FeeStatus status;
        private String studentName;
        private BigDecimal amountPaid;
        private BigDecimal balanceDue;

        public Integer getId() { return id; }
        public void setId(Integer id) { this.id = id; }
        public Integer getStudentId() { return studentId; }
        public void setStudentId(Integer studentId) { this.studentId = studentId; }
        public FeeType getFeeType() { return feeType; }
        public void setFeeType(FeeType feeType) { this.feeType = feeType; }
        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public LocalDate getDueDate() { return dueDate; }
        public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
        public String getMonthYear() { return monthYear; }
        public void setMonthYear(String monthYear) { this.monthYear = monthYear; }
        public FeeStatus getStatus() { return status; }
        public void setStatus(FeeStatus status) { this.status = status; }
        public String getStudentName() { return studentName; }
        public void setStudentName(String studentName) { this.studentName = studentName; }
        public BigDecimal getAmountPaid() { return amountPaid; }
        public void setAmountPaid(BigDecimal amountPaid) { this.amountPaid = amountPaid; }
        public BigDecimal getBalanceDue() { return balanceDue; }
        public void setBalanceDue(BigDecimal balanceDue) { this.balanceDue = balanceDue; }
    }

    public static class PayableFeeResponse {
        private Integer id;
        private Integer studentId;
        private String studentName;
        private FeeType feeType;
        private BigDecimal amount;
        private BigDecimal amountPaid;
        private BigDecimal balanceDue;
        private FeeStatus status;
        private LocalDate dueDate;
        private String monthYear;

        public Integer getId() { return id; }
        public void setId(Integer id) { this.id = id; }
        public Integer getStudentId() { return studentId; }
        public void setStudentId(Integer studentId) { this.studentId = studentId; }
        public String getStudentName() { return studentName; }
        public void setStudentName(String studentName) { this.studentName = studentName; }
        public FeeType getFeeType() { return feeType; }
        public void setFeeType(FeeType feeType) { this.feeType = feeType; }
        public BigDecimal getAmount() { return amount; }
        public void setAmount(BigDecimal amount) { this.amount = amount; }
        public BigDecimal getAmountPaid() { return amountPaid; }
        public void setAmountPaid(BigDecimal amountPaid) { this.amountPaid = amountPaid; }
        public BigDecimal getBalanceDue() { return balanceDue; }
        public void setBalanceDue(BigDecimal balanceDue) { this.balanceDue = balanceDue; }
        public FeeStatus getStatus() { return status; }
        public void setStatus(FeeStatus status) { this.status = status; }
        public LocalDate getDueDate() { return dueDate; }
        public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
        public String getMonthYear() { return monthYear; }
        public void setMonthYear(String monthYear) { this.monthYear = monthYear; }
    }

    public static class PaymentCreateRequest {
        private Integer feeRecordId;
        private BigDecimal amountPaid;
        private LocalDate paymentDate;
        private String mode = "cash";
        private String receiptNo;

        public Integer getFeeRecordId() { return feeRecordId; }
        public void setFeeRecordId(Integer feeRecordId) { this.feeRecordId = feeRecordId; }
        public BigDecimal getAmountPaid() { return amountPaid; }
        public void setAmountPaid(BigDecimal amountPaid) { this.amountPaid = amountPaid; }
        public LocalDate getPaymentDate() { return paymentDate; }
        public void setPaymentDate(LocalDate paymentDate) { this.paymentDate = paymentDate; }
        public String getMode() { return mode; }
        public void setMode(String mode) { this.mode = mode; }
        public String getReceiptNo() { return receiptNo; }
        public void setReceiptNo(String receiptNo) { this.receiptNo = receiptNo; }
    }

    public static class PaymentResponse {
        private Integer id;
        private Integer feeRecordId;
        private BigDecimal amountPaid;
        private LocalDate paymentDate;
        private String mode;
        private String receiptNo;

        public Integer getId() { return id; }
        public void setId(Integer id) { this.id = id; }
        public Integer getFeeRecordId() { return feeRecordId; }
        public void setFeeRecordId(Integer feeRecordId) { this.feeRecordId = feeRecordId; }
        public BigDecimal getAmountPaid() { return amountPaid; }
        public void setAmountPaid(BigDecimal amountPaid) { this.amountPaid = amountPaid; }
        public LocalDate getPaymentDate() { return paymentDate; }
        public void setPaymentDate(LocalDate paymentDate) { this.paymentDate = paymentDate; }
        public String getMode() { return mode; }
        public void setMode(String mode) { this.mode = mode; }
        public String getReceiptNo() { return receiptNo; }
        public void setReceiptNo(String receiptNo) { this.receiptNo = receiptNo; }
    }
}
