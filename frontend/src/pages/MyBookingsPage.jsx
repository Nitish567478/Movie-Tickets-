import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { cancelBooking, fetchMyBookings } from '../services/bookingApi.js';
import { formatCurrency, formatDateTime } from '../utils/formatters.js';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pendingCancelId, setPendingCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyBookings({ page: 1, limit: 20 });
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message || 'Unable to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async (bookingId) => {
    setCancellingId(bookingId);
    setError('');
    setFeedback('');
    try {
      const result = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) => (item._id === bookingId ? result.booking : item))
      );
      setFeedback('Booking cancelled and tickets restored to event availability.');
      setPendingCancelId(null);
    } catch (err) {
      setError(err.message || 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return <LoadingState message="Loading your bookings..." />;
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your reservations and cancel eligible upcoming bookings.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Browse events
        </Link>
      </div>

      <ErrorMessage message={error} />

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            No bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events to book your first ticket.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const eventInfo = booking.event || booking.eventSnapshot || {};
            const startsAt = eventInfo.startsAt;
            const eventNotStarted =
              Boolean(startsAt) && new Date(startsAt) > new Date();
            const canCancel =
              booking.status === 'confirmed' &&
              Boolean(booking.event) &&
              eventNotStarted;
            const isConfirming = pendingCancelId === booking._id;

            return (
              <article
                key={booking._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          booking.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {booking.status}
                      </span>
                      {eventInfo.eventCode && (
                        <span className="font-mono text-xs text-slate-500">
                          {eventInfo.eventCode}
                        </span>
                      )}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {eventInfo.name || 'Event'}
                    </h2>
                    <p className="text-sm text-slate-600">{eventInfo.venue}</p>
                    <p className="text-sm text-slate-700">
                      Event time: {formatDateTime(startsAt)}
                    </p>
                    {booking.seats && booking.seats.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {booking.seats.map((seat) => (
                          <span
                            key={seat.seatNumber}
                            className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {seat.seatNumber} ({seat.category} ·{' '}
                            {formatCurrency(seat.priceAtBooking)})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-sm text-slate-600">
                      {booking.tickets} ticket(s)
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Booked: {formatDateTime(booking.bookedAt)}
                    </p>
                  </div>
                </div>

                {canCancel && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {isConfirming ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p className="text-sm font-medium text-amber-900">
                          Are you sure you want to cancel this booking for{' '}
                          {booking.tickets} ticket(s)?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={cancellingId === booking._id}
                            onClick={() => handleConfirmCancel(booking._id)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            {cancellingId === booking._id
                              ? 'Cancelling...'
                              : 'Confirm Cancellation'}
                          </button>
                          <button
                            type="button"
                            disabled={cancellingId === booking._id}
                            onClick={() => setPendingCancelId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Keep Booking
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingCancelId(booking._id)}
                        className="rounded-lg border border-rose-300 px-3.5 py-1.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
