import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/students', label: 'Students' },
  { to: '/rooms', label: 'Rooms' },
  { to: '/mess', label: 'Mess' },
  { to: '/fees', label: 'Fees' },
  { to: '/reports', label: 'Reports' },
];

export default function DashboardLayout() {
  const { receptionist, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <h1>Hostel Management</h1>
        <p className="sidebar-user">
          Receptionist: <strong>{receptionist?.full_name || receptionist?.username}</strong>
        </p>
        <nav>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => (isActive ? 'active' : undefined)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <button type="button" className="sidebar-logout" onClick={handleLogout}>
          Log out
        </button>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
