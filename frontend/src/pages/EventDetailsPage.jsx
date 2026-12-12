import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import QuantitySelector from '../components/QuantitySelector.jsx';
import {
  fetchEventById,
  fetchEventShowtimes,
} from '../services/eventApi.js';
import {
  formatCurrency,
  formatDateOnly,
  formatTimeOnly,
} from '../utils/formatters.js';
import { getEventPosterUrl } from '../utils/eventPosters.js';

const DEFAULT_MAX_TICKETS =
  Number(import.meta.env.VITE_MAX_TICKETS_PER_BOOKING) || 10;

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [showtimes, setShowtimes] = useState([]);
  const [selectedShowtimeId, setSelectedShowtimeId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tickets, setTickets] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchEventById(id), fetchEventShowtimes(id).catch(() => null)])
      .then(([loadedEvent, showtimeData]) => {
        if (!active) return;
        setEvent(loadedEvent);
        const list = showtimeData?.showtimes || [];
        setShowtimes(list);
        if (list.length > 0) {
          setSelectedShowtimeId(list[0]._id);
        }
        setTickets(1);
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

  const posterUrl = getEventPosterUrl(event);
  const activeShowtime =
    showtimes.find((s) => s._id === selectedShowtimeId) || showtimes[0] || null;

  const startsAt = activeShowtime?.startsAt || event.startsAt;
  const totalCapacity =
    activeShowtime?.totalSeats ?? event.totalSeats ?? event.availableSeats;
  const availableSeats =
    activeShowtime?.availableSeats ?? event.availableSeats;
  const bookedSeats = Math.max(0, totalCapacity - availableSeats);

  const hasStarted = new Date(startsAt) <= new Date();
  const soldOut = availableSeats <= 0;
  const maxSelectable = soldOut
    ? 1
    : Math.min(DEFAULT_MAX_TICKETS, availableSeats);

  const estimatedTotal = !soldOut ? event.ticketPrice * tickets : 0;

  let buttonLabel = 'Continue to Select Seats';
  if (hasStarted) buttonLabel = 'Event Started';
  else if (soldOut) buttonLabel = 'Sold Out';

  const handleProceedToSeatSelection = (e) => {
    e.preventDefault();
    if (!activeShowtime || hasStarted || soldOut) return;

    navigate(`/showtimes/${activeShowtime._id}/seats?tickets=${tickets}`, {
      state: {
        eventId: event._id,
        showtimeId: activeShowtime._id,
        requestedQuantity: tickets,
      },
    });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link
        to="/"
        className="inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700"
      >
        &larr; Back to upcoming events
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {posterUrl && (
          <div className="aspect-video w-full bg-slate-900">
            <img
              src={posterUrl}
              alt={`${event.name} poster`}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold capitalize text-indigo-800">
                {event.category}
              </span>
              {event.language && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {event.language}
                </span>
              )}
              {event.genre && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  {event.genre}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-slate-500">
              Code: {event.eventCode}
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-bold text-slate-900 sm:text-3xl">
            {event.name}
          </h1>

          {event.description && (
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {event.description}
            </p>
          )}

          <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Theatre / Venue
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {activeShowtime?.theatreName || event.venue}
              </dd>
            </div>

            {(activeShowtime?.theatreLocation || event.theatreLocation) && (
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">
                  Location
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {activeShowtime?.theatreLocation || event.theatreLocation}
                </dd>
              </div>
            )}

            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Date &amp; Showtime (Local)
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {formatDateOnly(startsAt)} · {formatTimeOnly(startsAt)}
              </dd>
            </div>

            {event.durationMinutes && (
              <div>
                <dt className="text-xs font-semibold uppercase text-slate-500">
                  Duration
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">
                  {event.durationMinutes} mins
                </dd>
              </div>
            )}

            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Starting Ticket Price
              </dt>
              <dd className="mt-1 text-base font-bold text-slate-900">
                {formatCurrency(event.ticketPrice)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Theatre Capacity &amp; Seats
              </dt>
              <dd className="mt-1 text-sm text-slate-800">
                <span
                  className={`font-semibold ${
                    soldOut ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {availableSeats} available
                </span>{' '}
                · {bookedSeats} booked · {totalCapacity} total capacity
              </dd>
            </div>
          </dl>

          {showtimes.length > 1 && (
            <div className="mt-4">
              <label
                htmlFor="select-showtime"
                className="block text-sm font-semibold text-slate-700"
              >
                Select Showtime
              </label>
              <select
                id="select-showtime"
                value={selectedShowtimeId}
                onChange={(e) => setSelectedShowtimeId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {showtimes.map((st) => (
                  <option key={st._id} value={st._id}>
                    {st.theatreName} — {formatDateOnly(st.startsAt)}{' '}
                    {formatTimeOnly(st.startsAt)} ({st.availableSeats} seats left)
                  </option>
                ))}
              </select>
            </div>
          )}

          <form
            onSubmit={handleProceedToSeatSelection}
            className="mt-6 space-y-4"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <QuantitySelector
                value={tickets}
                min={1}
                max={maxSelectable}
                disabled={hasStarted || soldOut}
                onChange={setTickets}
              />

              <div className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs font-medium text-slate-500">
                  Estimated base total (final price depends on selected seat
                  categories)
                </p>
                <p
                  data-testid="estimated-total"
                  className="text-xl font-bold text-slate-900"
                >
                  {formatCurrency(estimatedTotal)}
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={hasStarted || soldOut || !activeShowtime}
              className="w-full rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto"
            >
              {buttonLabel}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
