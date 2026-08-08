import { useEffect, useState } from 'react';
import {
  createFee,
  getFees,
  getPayableFees,
  getPayments,
  getStudents,
  recordPayment,
} from '../../api/client';

const emptyFeeForm = {
  student_id: '',
  fee_type: 'hostel',
  amount: '',
  due_date: '',
  month_year: '',
};

const emptyPayForm = {
  fee_record_id: '',
  amount_paid: '',
  payment_date: new Date().toISOString().slice(0, 10),
  mode: 'cash',
};

export default function FeesPage() {
  const [fees, setFees] = useState([]);
  const [payableFees, setPayableFees] = useState([]);
  const [payments, setPayments] = useState([]);
  const [students, setStudents] = useState([]);
  const [feeForm, setFeeForm] = useState(emptyFeeForm);
  const [payForm, setPayForm] = useState(emptyPayForm);
  const [error, setError] = useState('');
  const [payError, setPayError] = useState('');

  const load = async () => {
    setError('');
    try {
      const [f, payable, p, s] = await Promise.all([
        getFees(),
        getPayableFees(),
        getPayments(),
        getStudents(),
      ]);
      setFees(f.data);
      setPayableFees(payable.data);
      setPayments(p.data);
      setStudents(s.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'Failed to load fee data. Make sure the backend is running on port 8000.'
      );
    }
  };

  useEffect(() => {
    load();
  }, []);

  const addFee = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createFee({
        student_id: Number(feeForm.student_id),
        fee_type: feeForm.fee_type,
        amount: Number(feeForm.amount),
        due_date: feeForm.due_date || null,
        month_year: feeForm.month_year || null,
      });
      setFeeForm(emptyFeeForm);
      await load();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create fee');
    }
  };

  const handleFeeSelect = (feeId) => {
    const selected = payableFees.find((f) => String(f.id) === String(feeId));
    setPayForm({
      ...payForm,
      fee_record_id: feeId,
      amount_paid: selected ? String(selected.balance_due) : '',
    });
    setPayError('');
  };

  const addPayment = async (e) => {
    e.preventDefault();
    setPayError('');
    try {
      await recordPayment({
        fee_record_id: Number(payForm.fee_record_id),
        amount_paid: Number(payForm.amount_paid),
        payment_date: payForm.payment_date,
        mode: payForm.mode,
      });
      setPayForm(emptyPayForm);
      await load();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setPayError(
        typeof detail === 'string' ? detail : detail?.[0]?.msg || 'Failed to record payment'
      );
    }
  };

  return (
    <div>
      <div className="page-header">
        <h2>Fee Management</h2>
        <p>Track hostel fees, record payments, and view receipts.</p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="card">
        <h3>Create Fee</h3>
        <form onSubmit={addFee}>
          <div className="form-grid">
            <label>
              Student
              <select
                value={feeForm.student_id}
                onChange={(e) => setFeeForm({ ...feeForm, student_id: e.target.value })}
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
              Type
              <select
                value={feeForm.fee_type}
                onChange={(e) => setFeeForm({ ...feeForm, fee_type: e.target.value })}
              >
                <option value="hostel">Hostel</option>
                <option value="mess">Mess</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              Amount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={feeForm.amount}
                onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
                required
              />
            </label>
            <label>
              Due Date
              <input
                type="date"
                value={feeForm.due_date}
                onChange={(e) => setFeeForm({ ...feeForm, due_date: e.target.value })}
              />
            </label>
            <label>
              Month (for mess fees)
              <input
                placeholder="2025-05"
                value={feeForm.month_year}
                onChange={(e) => setFeeForm({ ...feeForm, month_year: e.target.value })}
              />
            </label>
          </div>
          <button type="submit">Add Fee</button>
        </form>
      </div>

      <div className="card">
        <h3>Record Payment</h3>
        {payableFees.length === 0 ? (
          <p className="fee-hint">
            No unpaid fees available. Create a fee above first, or all fees are already paid.
          </p>
        ) : null}
        {payError && <p className="error">{payError}</p>}
        <form onSubmit={addPayment}>
          <div className="form-grid">
            <label>
              Fee Record
              <select
                value={payForm.fee_record_id}
                onChange={(e) => handleFeeSelect(e.target.value)}
                required
              >
                <option value="">Select fee to pay</option>
                {payableFees.map((f) => (
                  <option key={f.id} value={f.id}>
                    #{f.id} — {f.student_name} — {f.fee_type} — due ₹{f.balance_due} (
                    {f.status})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount Paid (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={payForm.amount_paid}
                onChange={(e) => setPayForm({ ...payForm, amount_paid: e.target.value })}
                required
              />
            </label>
            <label>
              Payment Date
              <input
                type="date"
                value={payForm.payment_date}
                onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })}
                required
              />
            </label>
            <label>
              Mode
              <select
                value={payForm.mode}
                onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="bank">Bank Transfer</option>
              </select>
            </label>
          </div>
          <button type="submit" disabled={payableFees.length === 0}>
            Record Payment
          </button>
        </form>
      </div>

      <div className="card">
        <h3>Fee Records</h3>
        {fees.length === 0 ? (
          <p className="fee-hint">No fee records yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {fees.map((f) => (
                <tr key={f.id}>
                  <td>{f.id}</td>
                  <td>{f.student_name || f.student_id}</td>
                  <td>{f.fee_type}</td>
                  <td>₹{f.amount}</td>
                  <td>₹{f.amount_paid ?? 0}</td>
                  <td>₹{f.balance_due ?? f.amount}</td>
                  <td>{f.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Payments / Receipts</h3>
        {payments.length === 0 ? (
          <p className="fee-hint">No payments recorded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Fee ID</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Mode</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.receipt_no}</td>
                  <td>{p.fee_record_id}</td>
                  <td>₹{p.amount_paid}</td>
                  <td>{p.payment_date}</td>
                  <td>{p.mode}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
