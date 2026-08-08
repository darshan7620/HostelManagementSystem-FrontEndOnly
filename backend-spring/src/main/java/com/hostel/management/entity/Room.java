package com.hostel.management.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "rooms")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "room_no", nullable = false, unique = true, length = 10)
    private String roomNo;

    @Column(length = 20)
    private String block;

    private Integer capacity = 2;

    @Enumerated(EnumType.STRING)
    private RoomStatus status = RoomStatus.available;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getRoomNo() { return roomNo; }
    public void setRoomNo(String roomNo) { this.roomNo = roomNo; }
    public String getBlock() { return block; }
    public void setBlock(String block) { this.block = block; }
    public Integer getCapacity() { return capacity; }
    public void setCapacity(Integer capacity) { this.capacity = capacity; }
    public RoomStatus getStatus() { return status; }
    public void setStatus(RoomStatus status) { this.status = status; }
}
