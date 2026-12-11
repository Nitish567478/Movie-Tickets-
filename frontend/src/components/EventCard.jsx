import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDateTime } from '../utils/formatters.js';

const CATEGORY_STYLES = {
  movie: 'bg-rose-100 text-rose-800',
  concert: 'bg-purple-100 text-purple-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
  other: 'bg-slate-100 text-slate-700',
};

export default function EventCard({ event }) {
  const [imgFailed, setImgFailed] = useState(false);
  const soldOut = event.availableSeats <= 0;
  const badgeStyle = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.other;
  const showImage = Boolean(event.imageUrl) && !imgFailed;

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md">
      <div>
        {showImage ? (
          <div className="aspect-video w-full overflow-hidden bg-slate-900">
            <img
              src={event.imageUrl}
              alt={`${event.name} poster`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="flex aspect-video w-full items-end bg-gradient-to-br from-slate-800 via-indigo-900 to-slate-900 p-4">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-200">
              {event.category} · {event.eventCode}
            </span>
          </div>
        )}

        <div className="p-5 pb-0">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
            >
              {event.category}
            </span>
            <span className="font-mono text-xs text-slate-500">
              {event.eventCode}
            </span>
          </div>

          <h2 className="text-lg font-semibold text-slate-900">{event.name}</h2>
          <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
          <p className="mt-2 text-sm font-medium text-slate-700">
            {formatDateTime(event.startsAt)}
          </p>
        </div>
      </div>

      <div className="m-5 mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p
            className={`text-xs font-medium ${
              soldOut ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
          </p>
        </div>

        <Link
          to={`/events/${event._id}`}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600"
        >
          View &amp; Book
        </Link>
      </div>
    </article>
  );
}
