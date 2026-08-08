package com.hostel.management.repository;

import com.hostel.management.entity.RoomAllocation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoomAllocationRepository extends JpaRepository<RoomAllocation, Integer> {
}
