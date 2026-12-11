import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { fetchEventById } from '../services/eventApi.js';
import {
  formatCurrency,
  formatDateOnly,
  formatTimeOnly,
} from '../utils/formatters.js';

export default function EventDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  let buttonLabel = 'Confirm Booking';
  if (hasStarted) buttonLabel = 'Event Started';
  else if (soldOut) buttonLabel = 'Sold Out';

  const categoryPrices = event.seatConfig?.categoryPrices;
  const priceValues = categoryPrices
    ? Object.values(categoryPrices).filter((v) => typeof v === 'number')
    : [];
  const minCategoryPrice =
    priceValues.length > 0 ? Math.min(...priceValues) : event.ticketPrice;
  const maxCategoryPrice =
    priceValues.length > 0 ? Math.max(...priceValues) : event.ticketPrice;

  const handleProceedToSeats = () => {
    navigate(`/events/${event._id}/seats`);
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
                {event.venue}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Event Date
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {formatDateOnly(event.startsAt)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase text-slate-500">
                Showtime (Local)
              </dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {formatTimeOnly(event.startsAt)}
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
                Ticket Pricing
              </dt>
              <dd className="mt-1 text-base font-bold text-slate-900">
                {minCategoryPrice === maxCategoryPrice
                  ? formatCurrency(minCategoryPrice)
                  : `${formatCurrency(minCategoryPrice)} – ${formatCurrency(
                      maxCategoryPrice
                    )}`}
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

          {categoryPrices && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {['front', 'middle', 'back', 'corner'].map((cat) => (
                <div
                  key={cat}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-center"
                >
                  <p className="text-xs font-medium capitalize text-slate-500">
                    {cat}
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {formatCurrency(categoryPrices[cat] ?? event.ticketPrice)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
            <p className="text-xs text-slate-500">
              Select your preferred seats interactively on the theatre map next.
            </p>
            <button
              type="button"
              disabled={hasStarted || soldOut}
              onClick={handleProceedToSeats}
              className="w-full rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto"
            >
              {buttonLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
