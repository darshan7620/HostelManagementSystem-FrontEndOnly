package com.hostel.management.controller;

import com.hostel.management.entity.Student;
import com.hostel.management.exception.BadRequestException;
import com.hostel.management.exception.ResourceNotFoundException;
import com.hostel.management.repository.StudentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/students")
public class StudentController {

    private final StudentRepository studentRepository;

    public StudentController(StudentRepository studentRepository) {
        this.studentRepository = studentRepository;
    }

    @GetMapping
    public List<Student> list() {
        return studentRepository.findAll().stream()
                .sorted((a, b) -> a.getId().compareTo(b.getId()))
                .toList();
    }

    @GetMapping("/{id}")
    public Student get(@PathVariable Integer id) {
        return studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Student create(@RequestBody Student student) {
        if (studentRepository.findByRollNo(student.getRollNo()).isPresent()) {
            throw new BadRequestException("Roll number already exists");
        }
        return studentRepository.save(student);
    }

    @PutMapping("/{id}")
    public Student update(@PathVariable Integer id, @RequestBody Student updates) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        if (updates.getRollNo() != null) student.setRollNo(updates.getRollNo());
        if (updates.getFullName() != null) student.setFullName(updates.getFullName());
        if (updates.getEmail() != null) student.setEmail(updates.getEmail());
        if (updates.getPhone() != null) student.setPhone(updates.getPhone());
        if (updates.getCourse() != null) student.setCourse(updates.getCourse());
        return studentRepository.save(student);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Integer id) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        studentRepository.delete(student);
    }
}
