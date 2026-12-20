import client from './client';

const unwrap = (response) => response.data;

// Public
export const createTicket = (customer_name) =>
  client.post('/tickets', { customer_name }).then(unwrap);

export const getTicket = (id, signal) =>
  client.get(`/tickets/${encodeURIComponent(id)}`, { signal }).then(unwrap);

// Staff
export const login = (email, password) =>
  client.post('/staff/login', { email, password }).then(unwrap);

export const registerStaff = (name, email, password) =>
  client.post('/staff/register', { name, email, password }).then(unwrap);

export const logout = () =>
  client.post('/staff/logout').then(unwrap);

export const getStaffTickets = (signal) =>
  client.get('/staff/tickets', { signal }).then(unwrap);

export const callNext = () =>
  client.post('/staff/tickets/call-next').then(unwrap);

export const completeTicket = (id) =>
  client.post(`/staff/tickets/${encodeURIComponent(id)}/complete`).then(unwrap);

export const skipTicket = (id) =>
  client.post(`/staff/tickets/${encodeURIComponent(id)}/skip`).then(unwrap);
