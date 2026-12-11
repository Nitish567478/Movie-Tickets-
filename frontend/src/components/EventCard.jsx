import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatCurrency,
  formatDateOnly,
  formatTimeOnly,
} from '../utils/formatters.js';

const CATEGORY_STYLES = {
  movie: 'bg-rose-50 text-rose-700 border-rose-200/80',
  concert: 'bg-violet-50 text-violet-700 border-violet-200/80',
  conference: 'bg-sky-50 text-sky-700 border-sky-200/80',
  sports: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  theatre: 'bg-amber-50 text-amber-800 border-amber-200/80',
  other: 'bg-slate-100 text-slate-700 border-slate-200/80',
};

function getSeatAvailabilityMeta(availableSeats, totalSeats) {
  const safeAvailable = Math.max(0, Number(availableSeats ?? 0));
  const safeTotal = Math.max(safeAvailable, Number(totalSeats ?? safeAvailable));
  const ratio = safeTotal > 0 ? safeAvailable / safeTotal : 0;
  const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));

  if (safeAvailable <= 0) {
    return {
      available: 0,
      total: safeTotal,
      pct: 0,
      label: 'Sold Out',
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
      barClass: 'bg-rose-500',
    };
  }
  if (ratio <= 0.2 || safeAvailable <= 5) {
    return {
      available: safeAvailable,
      total: safeTotal,
      pct,
      label: 'Almost Sold Out',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      barClass: 'bg-rose-600',
    };
  }
  if (ratio <= 0.5) {
    return {
      available: safeAvailable,
      total: safeTotal,
      pct,
      label: 'Limited Seats',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      barClass: 'bg-amber-500',
    };
  }
  return {
    available: safeAvailable,
    total: safeTotal,
    pct,
    label: 'High Availability',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    barClass: 'bg-emerald-600',
  };
}

export default function EventCard({ event }) {
  const [imgFailed, setImgFailed] = useState(false);
  const badgeStyle = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.other;
  const showImage = Boolean(event.imageUrl) && !imgFailed;
  const availability = getSeatAvailabilityMeta(
    event.availableSeats,
    event.totalSeats
  );
  const soldOut = availability.available <= 0;
  const distinctGenre =
    event.genre &&
    event.genre.trim().toLowerCase() !==
      (event.category || '').trim().toLowerCase()
      ? event.genre
      : '';
  const subMeta = [event.language, distinctGenre].filter(Boolean).join(' · ');

  return (
    <article className="group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md">
      <div>
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
          {showImage ? (
            <img
              src={event.imageUrl}
              alt={`${event.name} poster`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-end bg-gradient-to-br from-violet-800 via-purple-900 to-slate-900 p-4">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-violet-200">
                {event.category} &middot; {event.eventCode}
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-slate-950/55 via-slate-950/15 to-transparent p-3">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize backdrop-blur-xs ${badgeStyle}`}
            >
              {event.category}
            </span>
            <span className="rounded-md bg-slate-950/65 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-xs">
              {event.eventCode}
            </span>
          </div>
        </div>

        <div className="p-5 pb-0">
          <h2
            title={event.name}
            className="line-clamp-2 min-h-[3.25rem] text-lg font-bold leading-snug text-slate-900 transition-colors group-hover:text-violet-800"
          >
            {event.name}
          </h2>

          {subMeta && (
            <p className="mt-1 truncate text-xs font-medium text-violet-700">
              {subMeta}
            </p>
          )}

          <div className="mt-3 space-y-1.5 text-sm text-slate-600">
            <p className="flex items-center gap-1.5 truncate" title={event.venue}>
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              <span className="truncate">{event.venue}</span>
            </p>

            <p className="flex items-center gap-1.5 font-medium text-slate-700">
              <svg
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span>{formatDateOnly(event.startsAt)}</span>
              <span className="text-slate-300" aria-hidden="true">
                &middot;
              </span>
              <span>{formatTimeOnly(event.startsAt)}</span>
            </p>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50/90 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                {availability.available} / {availability.total} Seats Available
              </span>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${availability.badgeClass}`}
              >
                {availability.label}
              </span>
            </div>
            <div
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${availability.barClass}`}
                style={{ width: `${availability.pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="m-5 mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xl font-bold tracking-tight text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p className="text-[11px] font-medium text-slate-500">per ticket</p>
        </div>

        {soldOut ? (
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-xl bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-500"
          >
            Sold Out
          </button>
        ) : (
          <Link
            to={`/events/${event._id}`}
            className="inline-flex items-center gap-1 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-800 focus:outline-2 focus:outline-offset-2 focus:outline-violet-600"
          >
            <span>View &amp; Book</span>
          </Link>
        )}
      </div>
    </article>
  );
}
