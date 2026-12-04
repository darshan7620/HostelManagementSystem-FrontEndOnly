import { useEffect, useState } from 'react';
import {
  createStudent,
  deleteStudent,
  listStudents,
  updateStudent,
} from '../../services/studentService';
import { getApiError } from '../../utils/apiError';

const emptyForm = { roll_no: '', full_name: '', email: '', phone: '', course: '' };

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    try {
      setStudents(listStudents());
      setError('');
    } catch (err) {
      setError(getApiError(err, 'Failed to load students.'));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editId) {
        await updateStudent(editId, form);
      } else {
        await createStudent(form);
      }
      setForm(emptyForm);
      setEditId(null);
      load();
    } catch (err) {
      setError(getApiError(err, 'Save failed'));
    }
  };

  const handleEdit = (student) => {
    setEditId(student.id);
    setForm({
      roll_no: student.roll_no,
      full_name: student.full_name,
      email: student.email || '',
      phone: student.phone || '',
      course: student.course || '',
    });
  };

  const handleDelete = (id) => {
    if (!confirm('Delete this student?')) return;
    try {
      deleteStudent(id);
      if (editId === id) {
        setEditId(null);
        setForm(emptyForm);
      }
      load();
    } catch (err) {
      setError(getApiError(err, 'Delete failed'));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Student Management</h2>
        <p>Add, update, delete, and view student records.</p>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h3>{editId ? 'Update Student' : 'Add Student'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <label>
              Roll No
              <input
                value={form.roll_no}
                onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
                required
              />
            </label>
            <label>
              Full Name
              <input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
              />
            </label>
            <label>
              Email
              <input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>
            <label>
              Phone
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label>
              Course
              <input
                value={form.course}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
              />
            </label>
          </div>
          <div className="actions">
            <button type="submit">{editId ? 'Update' : 'Add'}</button>
            {editId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setEditId(null);
                  setForm(emptyForm);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Roll No</th>
              <th>Name</th>
              <th>Course</th>
              <th>Phone</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.id}>
                <td>{s.roll_no}</td>
                <td>{s.full_name}</td>
                <td>{s.course}</td>
                <td>{s.phone}</td>
                <td className="actions">
                  <button type="button" onClick={() => handleEdit(s)}>
                    Edit
                  </button>
                  <button type="button" className="danger" onClick={() => handleDelete(s.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
