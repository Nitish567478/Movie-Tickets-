import { apiRequest } from './apiClient.js';

function buildQuery(params) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchUpcomingEvents({ page = 1, limit = 9 } = {}) {
  return apiRequest(`/events${buildQuery({ page, limit })}`);
}

export async function searchEvents(filters = {}) {
  return apiRequest(`/events/search${buildQuery(filters)}`);
}

export async function fetchEventById(id) {
  const data = await apiRequest(`/events/${id}`);
  return data.event;
}

export async function fetchEventShowtimes(eventId) {
  return apiRequest(`/events/${eventId}/showtimes`);
}

export async function createEvent(eventPayload) {
  const data = await apiRequest('/events', {
    method: 'POST',
    body: JSON.stringify(eventPayload),
  });
  return data.event;
}

export async function updateEvent(id, eventPayload) {
  const data = await apiRequest(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(eventPayload),
  });
  return data.event;
}

export async function deleteEvent(id) {
  const data = await apiRequest(`/events/${id}`, {
    method: 'DELETE',
  });
  return data.event;
}

export async function addSeatsToEvent(id, seats) {
  const data = await apiRequest(`/events/${id}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
  return data.event;
}

export async function fetchShowtimeSeats(showtimeId) {
  return apiRequest(`/showtimes/${showtimeId}/seats`);
}

export async function holdShowtimeSeats(showtimeId, seatIds) {
  return apiRequest(`/showtimes/${showtimeId}/seats/hold`, {
    method: 'POST',
    body: JSON.stringify({ seatIds }),
  });
}

export async function releaseShowtimeSeatHolds(showtimeId, seatIds = []) {
  return apiRequest(`/showtimes/${showtimeId}/seats/hold`, {
    method: 'DELETE',
    body: JSON.stringify({ seatIds }),
  });
}

export async function fetchAdminDashboard({ search = '', category = '' } = {}) {
  return apiRequest(`/admin/dashboard${buildQuery({ search, category })}`);
}

export async function fetchAdminSeats({ eventId = '', showtimeId = '' } = {}) {
  return apiRequest(`/admin/seats${buildQuery({ eventId, showtimeId })}`);
}

export async function fetchAdminBookings(filters = {}) {
  return apiRequest(`/admin/bookings${buildQuery(filters)}`);
}

export async function fetchAdminAnalytics() {
  return apiRequest('/admin/analytics');
}

export async function blockAdminSeat(seatId) {
  return apiRequest(`/admin/seats/${seatId}/block`, { method: 'PUT' });
}

export async function unblockAdminSeat(seatId) {
  return apiRequest(`/admin/seats/${seatId}/unblock`, { method: 'PUT' });
}

export async function updateShowtimeLayout(showtimeId, layoutConfig) {
  return apiRequest(`/admin/showtimes/${showtimeId}/layout`, {
    method: 'PUT',
    body: JSON.stringify(layoutConfig),
  });
}

export async function updateShowtimePricing(showtimeId, categoryPrices) {
  return apiRequest(`/admin/showtimes/${showtimeId}/pricing`, {
    method: 'PATCH',
    body: JSON.stringify({ categoryPrices }),
  });
}
