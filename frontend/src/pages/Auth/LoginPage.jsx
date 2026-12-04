import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getApiError } from '../../utils/apiError';
import './Auth.css';

export default function LoginPage() {
  const { login, notice, dismissNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/students';

  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Show a pending one-time notice (legacy JWT or expired session), then
  // remove it from storage so it is not shown again after a refresh.
  useEffect(() => {
    if (notice && !sessionNotice) {
      setSessionNotice(notice);
      dismissNotice();
    }
  }, [notice, sessionNotice, dismissNotice]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form.username, form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Login failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link to="/" className="auth-back">
          ← Back to home
        </Link>
        <span className="auth-badge">Receptionist Portal</span>
        <h1>Sign in</h1>
        <p className="auth-subtitle">
          Log in to manage students, rooms, mess, fees, and reports.
        </p>
        {sessionNotice && <p className="auth-error">{sessionNotice}</p>}
        {error && <p className="auth-error">{error}</p>}
        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Username
            <input
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className="auth-btn" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <p className="auth-footer">
          New receptionist? <Link to="/signup">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
