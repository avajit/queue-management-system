import axios from 'axios';

const TOKEN_KEY = 'queue.staffToken';
const USER_KEY = 'queue.staffUser';
const TICKET_KEY = 'queue.ticketId';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browser modes
  }
}

function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted browser modes
  }
}

export const tokenStore = {
  get: () => safeGet(TOKEN_KEY),
  set: (token) => safeSet(TOKEN_KEY, token),
  clear: () => {
    safeRemove(TOKEN_KEY);
    safeRemove(USER_KEY);
  },
};

export const userStore = {
  get: () => {
    const raw = safeGet(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  set: (user) => safeSet(USER_KEY, JSON.stringify(user)),
  clear: () => safeRemove(USER_KEY),
};

export const ticketStore = {
  get: () => {
    const val = safeGet(TICKET_KEY);
    if (val && !isValidUuid(val)) {
      safeRemove(TICKET_KEY);
      return null;
    }
    return val;
  },
  set: (id) => {
    if (isValidUuid(id)) {
      safeSet(TICKET_KEY, id);
    }
  },
  clear: () => safeRemove(TICKET_KEY),
};

const client = axios.create({
  baseURL: '/api',
  headers: { Accept: 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = tokenStore.get();
  const isStaff = config.url?.startsWith('/staff') && config.url !== '/staff/login';
  if (token && isStaff) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? '';
    const isStaff = url.startsWith('/staff') && url !== '/staff/login';
    if (error.response?.status === 401 && isStaff) {
      tokenStore.clear();
      window.location.assign('/staff/login');
    }
    return Promise.reject(error);
  },
);

export function toApiError(error) {
  if (axios.isCancel(error)) {
    return { cancelled: true, status: 0, message: '', fieldErrors: {} };
  }
  if (!error.response) {
    return { status: 0, message: 'Could not reach the server.', fieldErrors: {} };
  }
  const { status, data } = error.response;
  const fieldErrors = Object.fromEntries(
    Object.entries(data?.errors ?? {}).map(([field, msgs]) => [field, msgs[0]]),
  );
  const message =
    status === 429
      ? 'Too many requests. Please try again shortly.'
      : (data?.message ?? 'Something went wrong.');
  return { status, message, fieldErrors };
}

export default client;
