import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem('hostel_auth');
  if (raw) {
    try {
      const { token } = JSON.parse(raw);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      /* ignore */
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url = error.config?.url || '';
    const isAuthRequest = url.includes('/auth/login') || url.includes('/auth/signup');
    if (error.response?.status === 401 && !isAuthRequest) {
      // Local authentication no longer uses JWT. Only a legacy envelope with a
      // real token may be cleared here; a local session must survive 401s from
      // business endpoints that have not been migrated yet.
      let isLegacySession = false;
      try {
        const raw = localStorage.getItem('hostel_auth');
        const parsed = raw ? JSON.parse(raw) : null;
        isLegacySession = Boolean(parsed?.token && parsed?.version === undefined);
      } catch {
        isLegacySession = false;
      }
      if (isLegacySession) {
        localStorage.removeItem('hostel_auth');
        if (!window.location.pathname.startsWith('/login') &&
            !window.location.pathname.startsWith('/signup') &&
            window.location.pathname !== '/') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export const login = (data) =>
  api.post('/auth/login', {
    username: data.username?.trim(),
    password: data.password,
  });

export const signup = (data) =>
  api.post('/auth/signup', {
    full_name: data.full_name?.trim(),
    email: data.email?.trim().toLowerCase(),
    username: data.username?.trim(),
    password: data.password,
    phone: data.phone?.trim() || null,
  });
export const getMe = () => api.get('/auth/me');

export const getStudents = () => api.get('/students');
export const createStudent = (data) => api.post('/students', data);
export const updateStudent = (id, data) => api.put(`/students/${id}`, data);
export const deleteStudent = (id) => api.delete(`/students/${id}`);

export const getRooms = () => api.get('/rooms');
export const getAvailableRooms = () => api.get('/rooms/available');
export const createRoom = (data) => api.post('/rooms', data);
export const assignRoom = (data) => api.post('/rooms/assign', data);
export const getAllocations = () => api.get('/rooms/allocations');

export const getMealPlans = () => api.get('/mess/plans');
export const recordAttendance = (data) => api.post('/mess/attendance', data);
export const getAttendance = (studentId) =>
  api.get('/mess/attendance', { params: studentId ? { student_id: studentId } : {} });
export const getMessBill = (studentId, monthYear) =>
  api.get(`/mess/bill/${studentId}/${monthYear}`);
export const generateMessFee = (studentId, monthYear) =>
  api.post(`/mess/bill/${studentId}/${monthYear}/generate`);

export const getFees = (studentId) =>
  api.get('/fees', { params: studentId ? { student_id: studentId } : {} });
export const getPayableFees = () => api.get('/fees/payable');
export const createFee = (data) => api.post('/fees', data);
export const recordPayment = (data) => api.post('/fees/payments', data);
export const getPayments = () => api.get('/fees/payments');

export const getStudentReport = () => api.get('/reports/students');
export const getOccupancyReport = () => api.get('/reports/occupancy');
export const getPaymentReport = () => api.get('/reports/payments');

export default api;
