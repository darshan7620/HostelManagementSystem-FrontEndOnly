package com.hostel.management.controller;

import com.hostel.management.entity.Room;
import com.hostel.management.entity.RoomAllocation;
import com.hostel.management.entity.RoomStatus;
import com.hostel.management.exception.BadRequestException;
import com.hostel.management.exception.ResourceNotFoundException;
import com.hostel.management.repository.RoomAllocationRepository;
import com.hostel.management.repository.RoomRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomRepository roomRepository;
    private final RoomAllocationRepository allocationRepository;

    public RoomController(RoomRepository roomRepository,
                          RoomAllocationRepository allocationRepository) {
        this.roomRepository = roomRepository;
        this.allocationRepository = allocationRepository;
    }

    @GetMapping
    public List<Room> list() {
        return roomRepository.findAll().stream()
                .sorted((a, b) -> a.getRoomNo().compareTo(b.getRoomNo()))
                .toList();
    }

    @GetMapping("/available")
    public List<Room> available() {
        return roomRepository.findByStatusOrderByRoomNoAsc(RoomStatus.available);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Room create(@RequestBody Room room) {
        if (room.getStatus() == null) room.setStatus(RoomStatus.available);
        if (room.getCapacity() == null) room.setCapacity(2);
        return roomRepository.save(room);
    }

    @PostMapping("/assign")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> assign(@RequestBody RoomAllocation allocation) {
        Room room = roomRepository.findById(allocation.getRoomId())
                .orElseThrow(() -> new ResourceNotFoundException("Room not found"));
        if (room.getStatus() != RoomStatus.available) {
            throw new BadRequestException("Room is not available");
        }
        room.setStatus(RoomStatus.occupied);
        roomRepository.save(room);
        RoomAllocation saved = allocationRepository.save(allocation);

        Map<String, Object> response = new HashMap<>();
        response.put("id", saved.getId());
        response.put("student_id", saved.getStudentId());
        response.put("room_id", saved.getRoomId());
        response.put("from_date", saved.getFromDate());
        response.put("to_date", saved.getToDate());
        response.put("room_no", room.getRoomNo());
        return response;
    }

    @GetMapping("/allocations")
    public List<Map<String, Object>> allocations() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (RoomAllocation row : allocationRepository.findAll()) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", row.getId());
            item.put("student_id", row.getStudentId());
            item.put("room_id", row.getRoomId());
            item.put("from_date", row.getFromDate());
            item.put("to_date", row.getToDate());
            roomRepository.findById(row.getRoomId())
                    .ifPresent(r -> item.put("room_no", r.getRoomNo()));
            result.add(item);
        }
        return result;
    }
}
