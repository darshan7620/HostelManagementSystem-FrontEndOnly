export function getApiError(err, fallback = 'Request failed') {
  if (err?.name === 'AppError') {
    if (err.fields && typeof err.fields === 'object') {
      const fieldMessage = Object.values(err.fields).find(
        (value) => typeof value === 'string' && value,
      );
      if (fieldMessage) return fieldMessage;
    }
    return err.message || fallback;
  }
  if (!err?.response) {
    return err?.message === 'Network Error'
      ? 'Cannot reach server. Start Spring Boot on port 8000 (backend-spring).'
      : fallback;
  }
  const data = err.response.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (Array.isArray(data?.detail)) return data.detail.map((d) => d.msg || d).join(', ');
  if (typeof data?.message === 'string') return data.message;
  return `${fallback} (HTTP ${err.response.status})`;
}
