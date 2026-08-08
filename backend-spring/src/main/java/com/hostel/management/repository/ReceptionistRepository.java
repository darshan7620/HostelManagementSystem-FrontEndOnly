package com.hostel.management.repository;

import com.hostel.management.entity.Receptionist;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ReceptionistRepository extends JpaRepository<Receptionist, Integer> {
    Optional<Receptionist> findByUsername(String username);
    Optional<Receptionist> findByEmail(String email);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
}
