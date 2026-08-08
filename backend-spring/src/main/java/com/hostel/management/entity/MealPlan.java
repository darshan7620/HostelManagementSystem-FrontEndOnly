package com.hostel.management.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "meal_plans")
public class MealPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "plan_name", nullable = false, length = 50)
    private String planName;

    @Column(name = "monthly_rate", nullable = false, precision = 10, scale = 2)
    private BigDecimal monthlyRate;

    @Column(name = "per_meal_rate", precision = 10, scale = 2)
    private BigDecimal perMealRate;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getPlanName() { return planName; }
    public void setPlanName(String planName) { this.planName = planName; }
    public BigDecimal getMonthlyRate() { return monthlyRate; }
    public void setMonthlyRate(BigDecimal monthlyRate) { this.monthlyRate = monthlyRate; }
    public BigDecimal getPerMealRate() { return perMealRate; }
    public void setPerMealRate(BigDecimal perMealRate) { this.perMealRate = perMealRate; }
}
