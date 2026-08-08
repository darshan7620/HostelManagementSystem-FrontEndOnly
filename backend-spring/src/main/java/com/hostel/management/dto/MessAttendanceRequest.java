package com.hostel.management.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.hostel.management.entity.MealType;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public class MessAttendanceRequest {

    @NotNull
    @JsonProperty("student_id")
    @JsonAlias("studentId")
    private Integer studentId;

    @NotNull
    @JsonProperty("attendance_date")
    @JsonAlias("attendanceDate")
    private LocalDate attendanceDate;

    @NotNull
    @JsonProperty("meal_type")
    @JsonAlias("mealType")
    private MealType mealType;

    private Boolean present = true;

    public Integer getStudentId() { return studentId; }
    public void setStudentId(Integer studentId) { this.studentId = studentId; }
    public LocalDate getAttendanceDate() { return attendanceDate; }
    public void setAttendanceDate(LocalDate attendanceDate) { this.attendanceDate = attendanceDate; }
    public MealType getMealType() { return mealType; }
    public void setMealType(MealType mealType) { this.mealType = mealType; }
    public Boolean getPresent() { return present; }
    public void setPresent(Boolean present) { this.present = present; }
}
