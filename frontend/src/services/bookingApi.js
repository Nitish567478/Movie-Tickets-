import { apiRequest } from './apiClient.js';

export async function createBooking(eventId, tickets) {
  return apiRequest(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
}

export async function confirmSeatBooking({
  showtimeId,
  seatIds,
  requestedQuantity,
}) {
  return apiRequest('/bookings/confirm', {
    method: 'POST',
    body: JSON.stringify({ showtimeId, seatIds, requestedQuantity }),
  });
}

export async function fetchMyBookings({ page = 1, limit = 10 } = {}) {
  return apiRequest(`/bookings/me?page=${page}&limit=${limit}`);
}

export async function cancelBooking(bookingId) {
  return apiRequest(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
}
