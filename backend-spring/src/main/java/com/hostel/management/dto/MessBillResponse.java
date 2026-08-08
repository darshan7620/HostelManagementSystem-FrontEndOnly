package com.hostel.management.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.math.BigDecimal;

public class MessBillResponse {

    @JsonProperty("student_id")
    private Integer studentId;

    @JsonProperty("month_year")
    private String monthYear;

    @JsonProperty("meals_attended")
    private long mealsAttended;

    @JsonProperty("per_meal_rate")
    private BigDecimal perMealRate;

    @JsonProperty("total_amount")
    private BigDecimal totalAmount;

    public Integer getStudentId() { return studentId; }
    public void setStudentId(Integer studentId) { this.studentId = studentId; }
    public String getMonthYear() { return monthYear; }
    public void setMonthYear(String monthYear) { this.monthYear = monthYear; }
    public long getMealsAttended() { return mealsAttended; }
    public void setMealsAttended(long mealsAttended) { this.mealsAttended = mealsAttended; }
    public BigDecimal getPerMealRate() { return perMealRate; }
    public void setPerMealRate(BigDecimal perMealRate) { this.perMealRate = perMealRate; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
}
