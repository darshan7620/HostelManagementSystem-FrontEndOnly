package com.hostel.management.repository;

import com.hostel.management.entity.Room;
import com.hostel.management.entity.RoomStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoomRepository extends JpaRepository<Room, Integer> {
    List<Room> findByStatusOrderByRoomNoAsc(RoomStatus status);
}
