import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchEventById } from '../services/eventApi.js';
import { createBooking } from '../services/bookingApi.js';
import { formatCurrency, formatDateTime } from '../utils/formatters.js';

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [ticketsInput, setTicketsInput] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchEventById(id)
      .then((loaded) => {
        if (active) setEvent(loaded);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load event details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <LoadingState message="Loading event details..." />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <ErrorMessage message={error} />
        <Link
          to="/"
          className="inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to events
        </Link>
      </div>
    );
  }

  if (!event) return null;

  const hasStarted = new Date(event.startsAt) <= new Date();
  const soldOut = event.availableSeats <= 0;
  const parsedTickets = Number(ticketsInput);
  const isValidQuantity =
    ticketsInput !== '' &&
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.availableSeats;

  const estimatedTotal = isValidQuantity
    ? event.ticketPrice * parsedTickets
    : 0;

  const handleBook = async (e) => {
    e.preventDefault();
    setBookingError('');
    setConfirmation(null);

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    if (!isValidQuantity) {
      setBookingError(
        `Please enter a whole number between 1 and ${event.availableSeats}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await createBooking(event._id, parsedTickets);
      setConfirmation(result.booking);
      setEvent((prev) => ({
        ...prev,
        availableSeats: result.availableSeats,
      }));
      setTicketsInput('1');
    } catch (err) {
      setBookingError(err.message || 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  let buttonLabel = 'Confirm Booking';
  if (hasStarted) buttonLabel = 'Event Started';
  else if (soldOut) buttonLabel = 'Sold Out';
  else if (submitting) buttonLabel = 'Booking...';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/"
        className="inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700"
      >
        &larr; Back to upcoming events
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {event.imageUrl && (
          <div className="aspect-video w-full bg-slate-900">
            <img
              src={event.imageUrl}
              alt={`${event.name} poster`}
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold capitalize text-indigo-800">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-500">
            Code: {event.eventCode}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
          {event.name}
        </h1>

        <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Venue
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {event.venue}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Date &amp; Time (Local)
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {formatDateTime(event.startsAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Ticket Price
            </dt>
            <dd className="mt-1 text-base font-bold text-slate-900">
              {formatCurrency(event.ticketPrice)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-slate-500">
              Availability
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold ${
                soldOut ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {soldOut
                ? 'Sold out (0 seats available)'
                : `${event.availableSeats} seats available`}
            </dd>
          </div>
        </dl>

        <form onSubmit={handleBook} className="mt-6 space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="sm:w-48">
              <label
                htmlFor="ticket-quantity"
                className="block text-sm font-semibold text-slate-700"
              >
                Ticket quantity
              </label>
              <input
                id="ticket-quantity"
                type="number"
                min="1"
                max={Math.max(1, event.availableSeats)}
                step="1"
                disabled={hasStarted || soldOut || submitting}
                value={ticketsInput}
                onChange={(e) => {
                  setTicketsInput(e.target.value);
                  setBookingError('');
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500 disabled:bg-slate-100"
              />
            </div>

            <div className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
              <p className="text-xs font-medium text-slate-500">
                Estimated total (finalized by server)
              </p>
              <p
                data-testid="estimated-total"
                className="text-lg font-bold text-slate-900"
              >
                {formatCurrency(estimatedTotal)}
              </p>
            </div>
          </div>

          {!isAuthenticated && !hasStarted && !soldOut && (
            <p className="text-sm text-slate-600">
              You will be asked to{' '}
              <Link
                to="/login"
                state={{ from: location }}
                className="font-semibold text-indigo-600 underline"
              >
                log in
              </Link>{' '}
              or{' '}
              <Link
                to="/register"
                state={{ from: location }}
                className="font-semibold text-indigo-600 underline"
              >
                register
              </Link>{' '}
              to complete your booking.
            </p>
          )}

          <ErrorMessage message={bookingError} />

          {confirmation && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
            >
              <p className="font-semibold">Booking confirmed!</p>
              <p className="mt-1">
                Reserved {confirmation.tickets} ticket(s) for{' '}
                {formatCurrency(confirmation.totalPrice)}.{' '}
                <Link
                  to="/bookings"
                  className="font-semibold underline hover:text-emerald-700"
                >
                  View My Bookings
                </Link>
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={
              hasStarted ||
              soldOut ||
              submitting ||
              (isAuthenticated && !isValidQuantity)
            }
            className="w-full rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto"
          >
            {buttonLabel}
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}
