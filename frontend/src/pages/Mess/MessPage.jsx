import { useEffect, useState } from 'react';
import {
  calculateBill,
  generateMessFee,
  listAttendance,
  recordAttendance,
} from '../../services/messService';
import { listStudents } from '../../services/studentService';
import { getApiError } from '../../utils/apiError';

export default function MessPage() {
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [bill, setBill] = useState(null);
  const [billError, setBillError] = useState('');
  const [attendanceError, setAttendanceError] = useState('');

  const [attendanceForm, setAttendanceForm] = useState({
    student_id: '',
    attendance_date: '',
    meal_type: 'lunch',
    present: true,
  });

  const [billStudentId, setBillStudentId] = useState('');
  const [monthYear, setMonthYear] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [calculating, setCalculating] = useState(false);

  const load = () => {
    try {
      setStudents(listStudents());
      setAttendance(listAttendance());
    } catch (err) {
      setAttendanceError(getApiError(err, 'Failed to load mess data.'));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitAttendance = (e) => {
    e.preventDefault();
    setAttendanceError('');
    try {
      recordAttendance({
        student_id: Number(attendanceForm.student_id),
        attendance_date: attendanceForm.attendance_date,
        meal_type: attendanceForm.meal_type,
        present: attendanceForm.present,
      });
      setAttendanceForm({
        student_id: attendanceForm.student_id,
        attendance_date: '',
        meal_type: 'lunch',
        present: true,
      });
      if (!billStudentId) {
        setBillStudentId(attendanceForm.student_id);
      }
      load();
    } catch (err) {
      setAttendanceError(getApiError(err, 'Failed to record attendance'));
    }
  };

  const calcBill = () => {
    setBillError('');
    setBill(null);
    if (!billStudentId) {
      setBillError('Please select a student for monthly bill calculation.');
      return;
    }
    if (!monthYear || !/^\d{4}-\d{2}$/.test(monthYear)) {
      setBillError('Enter month as YYYY-MM (e.g. 2026-05).');
      return;
    }
    setCalculating(true);
    try {
      setBill(calculateBill(Number(billStudentId), monthYear));
    } catch (err) {
      setBillError(getApiError(err, 'Failed to calculate bill'));
    } finally {
      setCalculating(false);
    }
  };

  const handleGenerateFee = () => {
    if (!billStudentId) {
      setBillError('Please select a student first.');
      return;
    }
    setBillError('');
    try {
      generateMessFee(Number(billStudentId), monthYear);
      alert('Mess fee record created/updated in Fees section.');
    } catch (err) {
      setBillError(getApiError(err, 'Failed to generate fee'));
    }
  };

  const selectedStudent = students.find((s) => String(s.id) === String(billStudentId));

  return (
    <div>
      <div className="page-header">
        <h2>Mess Management</h2>
        <p>Record daily attendance and calculate monthly mess bills.</p>
      </div>

      <div className="card">
        <h3>Record Attendance</h3>
        {attendanceError && <p className="error">{attendanceError}</p>}
        <form onSubmit={submitAttendance}>
          <div className="form-grid">
            <label>
              Student
              <select
                value={attendanceForm.student_id}
                onChange={(e) => setAttendanceForm({ ...attendanceForm, student_id: e.target.value })}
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
              Date
              <input
                type="date"
                value={attendanceForm.attendance_date}
                onChange={(e) =>
                  setAttendanceForm({ ...attendanceForm, attendance_date: e.target.value })
                }
                required
              />
            </label>
            <label>
              Meal
              <select
                value={attendanceForm.meal_type}
                onChange={(e) =>
                  setAttendanceForm({ ...attendanceForm, meal_type: e.target.value })
                }
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
              </select>
            </label>
          </div>
          <button type="submit">Record Attendance</button>
        </form>
      </div>

      <div className="card">
        <h3>Monthly Bill</h3>
        <p className="fee-hint">
          Select student and month, then calculate. Bill = meals attended × per-meal rate.
        </p>
        {billError && <p className="error">{billError}</p>}
        <div className="form-grid">
          <label>
            Student (for bill)
            <select
              value={billStudentId}
              onChange={(e) => {
                setBillStudentId(e.target.value);
                setBill(null);
                setBillError('');
              }}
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
            Month
            <input
              type="month"
              value={monthYear}
              onChange={(e) => {
                setMonthYear(e.target.value);
                setBill(null);
              }}
            />
          </label>
        </div>
        <div className="actions">
          <button type="button" onClick={calcBill} disabled={calculating}>
            {calculating ? 'Calculating...' : 'Calculate Bill'}
          </button>
          <button type="button" className="secondary" onClick={handleGenerateFee}>
            Generate Fee Record
          </button>
        </div>

        {bill && (
          <div className="stats" style={{ marginTop: '1rem' }}>
            {selectedStudent && (
              <p style={{ marginBottom: '0.75rem', color: '#475569' }}>
                Bill for <strong>{selectedStudent.full_name}</strong> — {bill.month_year}
              </p>
            )}
            <div className="stat-box">
              <span>Meals Attended</span>
              <strong>{bill.meals_attended}</strong>
            </div>
            <div className="stat-box">
              <span>Rate per Meal</span>
              <strong>₹{Number(bill.per_meal_rate).toFixed(2)}</strong>
            </div>
            <div className="stat-box stat-paid">
              <span>Total Amount</span>
              <strong>₹{Number(bill.total_amount).toFixed(2)}</strong>
            </div>
          </div>
        )}

        {bill && Number(bill.meals_attended) === 0 && (
          <p className="fee-hint" style={{ marginTop: '0.75rem' }}>
            No attendance found for this month. Record meals in the section above (use dates
            within {monthYear}).
          </p>
        )}
      </div>

      <div className="card">
        <h3>Recent Attendance</h3>
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Date</th>
              <th>Meal</th>
              <th>Present</th>
            </tr>
          </thead>
          <tbody>
            {attendance.length === 0 ? (
              <tr>
                <td colSpan={4}>No attendance recorded yet.</td>
              </tr>
            ) : (
              attendance.slice(0, 20).map((a) => (
                <tr key={a.id}>
                  <td>
                    {students.find((s) => s.id === a.student_id)?.full_name || a.student_id}
                  </td>
                  <td>{a.attendance_date}</td>
                  <td>{a.meal_type}</td>
                  <td>{a.present ? 'Yes' : 'No'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
