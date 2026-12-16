//calls to the API go through here. The address is /api because the same server hands out this app and the API.
import axios from 'axios';
export const api = axios.create({ baseURL: '/api' });

// Send the login token
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the login has expired, clear and go to the login screen
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    if (error.response?.status === 401 && !url.startsWith('/auth/')) {
      sessionStorage.clear();
      window.location.assign('/');
    }
    return Promise.reject(error);
  },
);

//API error into one message
export function errorMessage(error) {
  const data = error.response?.data;
  if (data?.details?.length) return data.details.map((d) => d.message).join(' · ');
  return data?.error || 'Something went wrong. Please try again.';
}
