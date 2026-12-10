import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:5000/api';

export const TOKEN_STORAGE_KEY = 'campusfind_token';
export const AUTH_EXPIRED_EVENT = 'campusfind:auth-expired';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Preserve request cancellation errors so component unmount aborts are ignored cleanly
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      error.message ||
      'Something went wrong while contacting the server.';

    const sentAuthHeader = Boolean(error.config?.headers?.Authorization);
    const requestUrl = String(error.config?.url || '');
    const isAuthCredentialRoute =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    // Clear expired/invalid tokens automatically and notify AuthProvider
    if (status === 401 && sentAuthHeader && !isAuthCredentialRoute) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.dispatchEvent(
        new CustomEvent(AUTH_EXPIRED_EVENT, {
          detail: {
            message: message || 'Your session has expired. Please log in again.',
          },
        })
      );
    }

    const normalizedError = new Error(message);
    normalizedError.status = status;
    normalizedError.details = error.response?.data?.details;
    return Promise.reject(normalizedError);
  }
);

export default api;
