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

export async function fetchEventSeats(eventId) {
  return apiRequest(`/events/${eventId}/seats`);
}

export async function holdEventSeats(eventId, seatIds) {
  return apiRequest(`/events/${eventId}/seats/hold`, {
    method: 'POST',
    body: JSON.stringify({ seatIds }),
  });
}

export async function releaseEventSeatHolds(eventId, seatIds = []) {
  return apiRequest(`/events/${eventId}/seats/hold`, {
    method: 'DELETE',
    body: JSON.stringify({ seatIds }),
  });
}

export async function updateEventSeatLayout(eventId, layoutConfig) {
  return apiRequest(`/events/${eventId}/seat-layout`, {
    method: 'PUT',
    body: JSON.stringify(layoutConfig),
  });
}

export async function updateEventSeatPricing(eventId, categoryPrices) {
  return apiRequest(`/events/${eventId}/seat-pricing`, {
    method: 'PATCH',
    body: JSON.stringify({ categoryPrices }),
  });
}
