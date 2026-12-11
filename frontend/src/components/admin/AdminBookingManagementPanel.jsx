import { useState } from 'react';
import LoadingState from '../LoadingState.jsx';
import { formatCurrency, formatDateTime } from '../../utils/formatters.js';

export default function AdminBookingManagementPanel({
  bookingData,
  events,
  loading,
  onFilter,
}) {
  const [filters, setFilters] = useState({
    search: '',
    eventId: '',
    status: '',
    fromDate: '',
    toDate: '',
  });
  const [selectedBooking, setSelectedBooking] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onFilter(filters);
  };

  const handleReset = () => {
    const empty = { search: '', eventId: '', status: '', fromDate: '', toDate: '' };
    setFilters(empty);
    onFilter(empty);
  };

  if (loading && !bookingData) {
    return <LoadingState message="Loading booking records..." />;
  }

  const bookings = bookingData?.bookings || [];
  const activeHolds = bookingData?.activeHolds || [];

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          Search &amp; Filter Bookings
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            name="search"
            type="text"
            aria-label="Search by booking ID or customer"
            placeholder="Booking ID, customer, email..."
            value={filters.search}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            name="eventId"
            aria-label="Filter bookings by event"
            value={filters.eventId}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All events</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>
                {ev.eventCode} — {ev.name}
              </option>
            ))}
          </select>
          <select
            name="status"
            aria-label="Filter bookings by status"
            value={filters.status}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <input
            name="fromDate"
            type="date"
            aria-label="Booking from date"
            value={filters.fromDate}
            onChange={handleChange}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Reset
            </button>
          </div>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">
          All Customer Bookings ({bookings.length})
        </h3>
        {bookings.length === 0 ? (
          <p className="text-sm text-slate-500">No bookings match your filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Booking ID</th>
                  <th className="py-2.5 pr-3">Customer</th>
                  <th className="py-2.5 pr-3">Event &amp; Theatre</th>
                  <th className="py-2.5 pr-3">Showtime</th>
                  <th className="py-2.5 pr-3">Seats</th>
                  <th className="py-2.5 pr-3">Qty</th>
                  <th className="py-2.5 pr-3">Total</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b._id}>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                      {b._id}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">
                        {b.user?.name || 'Customer'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {b.user?.email || '—'}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">
                        {b.event?.name || b.eventSnapshot?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {b.showtime?.theatreName ||
                          b.event?.venue ||
                          b.eventSnapshot?.venue}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {formatDateTime(
                        b.showtime?.startsAt ||
                          b.event?.startsAt ||
                          b.eventSnapshot?.startsAt
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-slate-700">
                      {b.seats && b.seats.length > 0
                        ? b.seats.map((s) => s.seatNumber).join(', ')
                        : 'Qty-based'}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{b.tickets}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {formatCurrency(b.totalPrice)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                          b.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedBooking(b)}
                        className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedBooking && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Booking Details — <span className="font-mono">{selectedBooking._id}</span>
            </h3>
            <button
              type="button"
              onClick={() => setSelectedBooking(null)}
              className="text-sm font-medium text-slate-600 underline"
            >
              Close
            </button>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <p>
              <strong>Customer:</strong> {selectedBooking.user?.name} (
              {selectedBooking.user?.email})
            </p>
            <p>
              <strong>Booked At:</strong>{' '}
              {formatDateTime(selectedBooking.bookedAt)}
            </p>
            <p>
              <strong>Status:</strong>{' '}
              <span className="capitalize">{selectedBooking.status}</span>
            </p>
            <p>
              <strong>Total Amount:</strong>{' '}
              {formatCurrency(selectedBooking.totalPrice)}
            </p>
          </div>
          {selectedBooking.seats && selectedBooking.seats.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedBooking.seats.map((s) => (
                <span
                  key={s.seatNumber}
                  className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
                >
                  {s.seatNumber} · {s.category} ·{' '}
                  {formatCurrency(s.priceAtBooking)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h3 className="mb-3 text-base font-semibold text-slate-900">
          Active Temporary Seat Holds ({activeHolds.length})
        </h3>
        {activeHolds.length === 0 ? (
          <p className="text-sm text-slate-500">
            No active temporary seat holds right now.
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {activeHolds.map((hold) => (
              <li
                key={hold._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950"
              >
                <span>
                  Seat <strong>{hold.seatNumber}</strong> ({hold.event?.name}) held by{' '}
                  {hold.heldBy?.name || 'Customer'} ({hold.heldBy?.email || '—'})
                </span>
                <span>Expires: {formatDateTime(hold.holdExpiresAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
