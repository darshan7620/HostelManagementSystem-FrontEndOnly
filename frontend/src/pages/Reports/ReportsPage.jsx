import { useEffect, useState } from 'react';
import {
  getOccupancyReport,
  getPaymentReport,
  getStudentReport,
} from '../../api/client';

function formatMoney(value) {
  const num = Number(value ?? 0);
  return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ReportsPage() {
  const [studentReport, setStudentReport] = useState(null);
  const [occupancy, setOccupancy] = useState(null);
  const [payments, setPayments] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setError('');
      try {
        const [s, o, p] = await Promise.all([
          getStudentReport(),
          getOccupancyReport(),
          getPaymentReport(),
        ]);
        setStudentReport(s.data);
        setOccupancy(o.data);
        setPayments(p.data);
      } catch (err) {
        setError(
          err.response?.data?.detail ||
            'Failed to load reports. Ensure the backend is running.'
        );
      }
    };
    load();
  }, []);

  return (
    <div>
      <div className="page-header">
        <h2>Reports</h2>
        <p>Student, room occupancy, and payment summaries.</p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="card">
        <h3>Student Report</h3>
        {studentReport && (
          <>
            <p>
              Total students: <strong>{studentReport.total_students}</strong>
            </p>
            <table>
              <thead>
                <tr>
                  <th>Roll No</th>
                  <th>Name</th>
                  <th>Course</th>
                </tr>
              </thead>
              <tbody>
                {studentReport.students.map((s) => (
                  <tr key={s.id}>
                    <td>{s.roll_no}</td>
                    <td>{s.full_name}</td>
                    <td>{s.course}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="card">
        <h3>Room Occupancy</h3>
        {occupancy && (
          <div className="stats">
            <div className="stat-box">
              <span>Total Rooms</span>
              <strong>{occupancy.total_rooms}</strong>
            </div>
            <div className="stat-box">
              <span>Occupied</span>
              <strong>{occupancy.occupied_rooms}</strong>
            </div>
            <div className="stat-box">
              <span>Available</span>
              <strong>{occupancy.available_rooms}</strong>
            </div>
            <div className="stat-box">
              <span>Allocations</span>
              <strong>{occupancy.active_allocations}</strong>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Payment & Billing Report</h3>
        {payments && (
          <>
            <div className="stats">
              <div className="stat-box stat-pending">
                <span>Pending Amount</span>
                <strong>₹{formatMoney(payments.pending_amount)}</strong>
                <small>{payments.pending_fees} pending + {payments.partial_fees ?? 0} partial fees</small>
              </div>
              <div className="stat-box stat-paid">
                <span>Paid Amount (Collected)</span>
                <strong>₹{formatMoney(payments.paid_amount ?? payments.total_collected)}</strong>
                <small>{payments.paid_fees} fully paid fees</small>
              </div>
              <div className="stat-box">
                <span>Total Billed</span>
                <strong>₹{formatMoney(payments.total_billed)}</strong>
                <small>All fee records combined</small>
              </div>
            </div>

            <div className="report-summary-row">
              <p>
                <strong>Summary:</strong> ₹{formatMoney(payments.pending_amount)} still pending
                out of ₹{formatMoney(payments.total_billed)} billed · ₹
                {formatMoney(payments.paid_amount ?? payments.total_collected)} collected
              </p>
            </div>

            <h4 style={{ marginTop: '1.25rem', marginBottom: '0.5rem' }}>Recent Payments</h4>
            {payments.recent_payments?.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Amount</th>
                    <th>Date</th>
                    <th>Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.recent_payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.receipt_no}</td>
                      <td>₹{formatMoney(p.amount_paid)}</td>
                      <td>{p.payment_date}</td>
                      <td>{p.mode || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="fee-hint">No payments recorded yet.</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
