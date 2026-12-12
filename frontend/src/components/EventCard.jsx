import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatCurrency,
  formatDateOnly,
  formatTimeOnly,
} from '../utils/formatters.js';
import { getEventPosterUrl } from '../utils/eventPosters.js';

const CATEGORY_TEXT = {
  movie: 'atlas-category--coral',
  concert: 'atlas-category--sage',
  conference: 'atlas-category--ink',
  sports: 'atlas-category--sage',
  theatre: 'atlas-category--coral',
  other: 'atlas-category--neutral',
};

function getSeatAvailabilityMeta(availableSeats, totalSeats) {
  const parsedAvailable = Number(availableSeats ?? 0);
  const parsedTotal = Number(totalSeats ?? 0);
  const safeAvailable = Number.isFinite(parsedAvailable)
    ? Math.max(0, parsedAvailable)
    : 0;
  const safeTotal = Number.isFinite(parsedTotal)
    ? Math.max(safeAvailable, parsedTotal)
    : safeAvailable;
  const ratio = safeTotal > 0 ? safeAvailable / safeTotal : 0;
  const pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));

  if (safeAvailable <= 0) {
    return {
      available: 0,
      total: safeTotal,
      pct: 0,
      label: 'Sold Out',
      textClass: 'atlas-availability--sold-out',
      barClass: 'atlas-availability__bar--sold-out',
    };
  }
  if (ratio <= 0.2 || safeAvailable <= 5) {
    return {
      available: safeAvailable,
      total: safeTotal,
      pct,
      label: 'Almost Sold Out',
      textClass: 'atlas-availability--sold-out',
      barClass: 'atlas-availability__bar--sold-out',
    };
  }
  if (ratio <= 0.5) {
    return {
      available: safeAvailable,
      total: safeTotal,
      pct,
      label: 'Limited Seats',
      textClass: 'atlas-availability--limited',
      barClass: 'atlas-availability__bar--limited',
    };
  }
  return {
    available: safeAvailable,
    total: safeTotal,
    pct,
    label: 'High Availability',
    textClass: 'atlas-availability--available',
    barClass: 'atlas-availability__bar--available',
  };
}

export default function EventCard({
  event,
  featured = false,
  compact = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const categoryStyle = CATEGORY_TEXT[event.category] || CATEGORY_TEXT.other;
  const posterUrl = getEventPosterUrl(event);
  const showImage = Boolean(posterUrl) && !imgFailed;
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
    <article
      className={`atlas-event-card group ${
        featured ? 'atlas-event-card--featured' : ''
      } ${compact ? 'atlas-event-card--compact' : ''}`}
    >
      <div className="atlas-event-card__media">
        {showImage ? (
          <img
            src={posterUrl}
            alt={`${event.name} poster`}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="atlas-event-card__image"
          />
        ) : (
          <div className="atlas-event-card__fallback">
            <span className="atlas-event-card__fallback-label">
              StagePass / {event.category}
            </span>
            <span className="atlas-event-card__fallback-title">
              {event.name}
            </span>
          </div>
        )}

        <div className="atlas-event-card__image-meta">
          <span className={`atlas-event-card__category ${categoryStyle}`}>
            {event.category}
          </span>
          <span className="atlas-event-card__code">
            {event.eventCode || 'STAGEPASS'}
          </span>
        </div>
      </div>

      <div className="atlas-event-card__body">
        <h2 title={event.name} className="atlas-event-card__title">
          {event.name}
        </h2>

        {subMeta && (
          <p className="atlas-event-card__submeta">{subMeta}</p>
        )}

        <div className="atlas-event-card__details">
          <p className="atlas-event-card__detail" title={event.venue}>
            <span className="atlas-event-card__detail-label">Venue</span>
            <span className="truncate">{event.venue}</span>
          </p>
          <p className="atlas-event-card__detail">
            <span className="atlas-event-card__detail-label">When</span>
            <span>
              {formatDateOnly(event.startsAt)} ·{' '}
              {formatTimeOnly(event.startsAt)}
            </span>
          </p>
        </div>

        <div className="atlas-event-card__availability">
          <span>
            {availability.available} / {availability.total} Seats Available
          </span>
          <span className={availability.textClass}>{availability.label}</span>
        </div>
        <div
          className="atlas-availability__track"
          role="progressbar"
          aria-label="Seat availability"
          aria-valuemin={0}
          aria-valuemax={availability.total}
          aria-valuenow={availability.available}
        >
          <div
            className={`atlas-availability__bar ${availability.barClass}`}
            style={{ width: `${availability.pct}%` }}
          />
        </div>
      </div>

      <div className="atlas-event-card__footer">
        <div>
          <p className="atlas-event-card__price">
            {formatCurrency(event.ticketPrice)}
          </p>
          <p className="atlas-event-card__price-label">per ticket</p>
        </div>

        {soldOut ? (
          <button
            type="button"
            disabled
            className="atlas-event-card__action atlas-event-card__action--disabled"
          >
            Sold Out
          </button>
        ) : (
          <Link
            to={`/events/${event._id}`}
            className="atlas-event-card__action"
          >
            View &amp; Book
          </Link>
        )}
      </div>
    </article>
  );
}
