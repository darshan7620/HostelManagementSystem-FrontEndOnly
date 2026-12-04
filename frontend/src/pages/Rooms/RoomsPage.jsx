import { useEffect, useState } from 'react';
import {
  createRoom,
  listAvailableRooms,
  listRooms,
} from '../../services/roomService';
import {
  assignRoom,
  listAllocations,
} from '../../services/allocationService';
import { listStudents } from '../../services/studentService';
import { getApiError } from '../../utils/apiError';

export default function RoomsPage() {
  const [rooms, setRooms] = useState([]);
  const [available, setAvailable] = useState([]);
  const [students, setStudents] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [error, setError] = useState('');
  const [roomForm, setRoomForm] = useState({
    room_no: '',
    block: '',
    capacity: 2,
    status: 'available',
  });
  const [assignForm, setAssignForm] = useState({
    student_id: '',
    room_id: '',
    from_date: '',
  });

  const load = () => {
    try {
      setRooms(listRooms());
      setAvailable(listAvailableRooms());
      setStudents(listStudents());
      setAllocations(listAllocations());
      setError('');
    } catch (err) {
      setError(getApiError(err, 'Failed to load rooms.'));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addRoom = async (e) => {
    e.preventDefault();
    try {
      createRoom(roomForm);
      setRoomForm({ room_no: '', block: '', capacity: 2, status: 'available' });
      setError('');
      load();
    } catch (err) {
      setError(getApiError(err, 'Save failed'));
    }
  };

  const handleAssign = (e) => {
    e.preventDefault();
    try {
      assignRoom({
        student_id: Number(assignForm.student_id),
        room_id: Number(assignForm.room_id),
        from_date: assignForm.from_date,
      });
      setAssignForm({ student_id: '', room_id: '', from_date: '' });
      setError('');
      load();
    } catch (err) {
      setError(getApiError(err, 'Assign failed'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Room Allocation</h2>
        <p>Assign rooms, check availability, and track room status.</p>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h3>Add Room</h3>
        <form onSubmit={addRoom}>
          <div className="form-grid">
            <label>
              Room No
              <input
                value={roomForm.room_no}
                onChange={(e) => setRoomForm({ ...roomForm, room_no: e.target.value })}
                required
              />
            </label>
            <label>
              Block
              <input
                value={roomForm.block}
                onChange={(e) => setRoomForm({ ...roomForm, block: e.target.value })}
              />
            </label>
            <label>
              Capacity
              <input
                type="number"
                value={roomForm.capacity}
                onChange={(e) => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
              />
            </label>
          </div>
          <button type="submit">Add Room</button>
        </form>
      </div>
      <div className="card">
        <h3>Assign Room</h3>
        <form onSubmit={handleAssign}>
          <div className="form-grid">
            <label>
              Student
              <select
                value={assignForm.student_id}
                onChange={(e) => setAssignForm({ ...assignForm, student_id: e.target.value })}
                required
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.roll_no})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Available Room
              <select
                value={assignForm.room_id}
                onChange={(e) => setAssignForm({ ...assignForm, room_id: e.target.value })}
                required
              >
                <option value="">Select room</option>
                {available.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.room_no} — {r.block}
                  </option>
                ))}
              </select>
            </label>
            <label>
              From Date
              <input
                type="date"
                value={assignForm.from_date}
                onChange={(e) => setAssignForm({ ...assignForm, from_date: e.target.value })}
                required
              />
            </label>
          </div>
          <button type="submit">Assign</button>
        </form>
      </div>
      <div className="card">
        <h3>All Rooms ({available.length} available)</h3>
        <table>
          <thead>
            <tr>
              <th>Room</th>
              <th>Block</th>
              <th>Capacity</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rooms.map((r) => (
              <tr key={r.id}>
                <td>{r.room_no}</td>
                <td>{r.block}</td>
                <td>{r.capacity}</td>
                <td>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h3>Allocations</h3>
        <table>
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Room</th>
              <th>From</th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((a) => (
              <tr key={a.id}>
                <td>{a.student_id}</td>
                <td>{a.room_no}</td>
                <td>{a.from_date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
