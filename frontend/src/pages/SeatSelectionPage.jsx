import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import SeatLayout from '../components/seats/SeatLayout.jsx';
import SeatLegend from '../components/seats/SeatLegend.jsx';
import SeatCategoryInfo from '../components/seats/SeatCategoryInfo.jsx';
import SeatSelectionSummary from '../components/seats/SeatSelectionSummary.jsx';
import BookingSummary from '../components/seats/BookingSummary.jsx';
import BookingConfirmation from '../components/seats/BookingConfirmation.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  fetchEventSeats,
  holdEventSeats,
  releaseEventSeatHolds,
} from '../services/eventApi.js';
import { confirmSeatBooking } from '../services/bookingApi.js';
import { formatDateOnly, formatTimeOnly } from '../utils/formatters.js';

export default function SeatSelectionPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [event, setEvent] = useState(null);
  const [seatConfig, setSeatConfig] = useState(null);
  const [seats, setSeats] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState([]);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busySeatAction, setBusySeatAction] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pageError, setPageError] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadLayout = useCallback(async () => {
    setPageError('');
    try {
      const data = await fetchEventSeats(eventId);
      setEvent(data.event);
      setSeatConfig(data.seatConfig);
      setSeats(data.seats || []);
      setSummary(data.summary || null);

      const nowMs = Date.now();
      const userHeld = (data.seats || []).filter(
        (s) =>
          s.status === 'held' &&
          user?.id &&
          s.heldBy === user.id &&
          (!s.holdExpiresAt || new Date(s.holdExpiresAt).getTime() > nowMs)
      );
      setSelectedSeatIds(userHeld.map((s) => s._id));
      setHoldExpiresAt(userHeld[0]?.holdExpiresAt || null);
    } catch (err) {
      setPageError(err.message || 'Unable to load seating layout.');
    } finally {
      setLoading(false);
    }
  }, [eventId, user?.id]);

  useEffect(() => {
    setLoading(true);
    loadLayout();
  }, [loadLayout]);

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedSeatIds.includes(s._id)),
    [seats, selectedSeatIds]
  );

  const handleToggleSeat = async (seat) => {
    setActionError('');

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    const isAlreadySelected = selectedSeatIds.includes(seat._id);
    const maxLimit = seatConfig?.maxSeatsPerBooking || 10;

    if (!isAlreadySelected && selectedSeatIds.length >= maxLimit) {
      setActionError(`You can select at most ${maxLimit} seats per booking.`);
      return;
    }

    setBusySeatAction(true);
    try {
      if (isAlreadySelected) {
        await releaseEventSeatHolds(eventId, [seat._id]);
        setSelectedSeatIds((prev) => prev.filter((id) => id !== seat._id));
        setSeats((prev) =>
          prev.map((s) =>
            s._id === seat._id
              ? { ...s, status: 'available', heldBy: null, holdExpiresAt: null }
              : s
          )
        );
      } else {
        const res = await holdEventSeats(eventId, [seat._id]);
        const heldSeat = res.heldSeats?.[0];
        setSelectedSeatIds((prev) =>
          prev.includes(seat._id) ? prev : [...prev, seat._id]
        );
        if (res.holdExpiresAt) {
          setHoldExpiresAt(res.holdExpiresAt);
        }
        setSeats((prev) =>
          prev.map((s) =>
            s._id === seat._id
              ? {
                  ...s,
                  ...(heldSeat || {}),
                  status: 'held',
                  heldBy: user?.id,
                  holdExpiresAt: res.holdExpiresAt || s.holdExpiresAt,
                }
              : s
          )
        );
      }
    } catch (err) {
      setActionError(err.message || 'Unable to update seat selection.');
      await loadLayout();
    } finally {
      setBusySeatAction(false);
    }
  };

  const handleConfirmBooking = async () => {
    setActionError('');
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (selectedSeatIds.length === 0) {
      setActionError('Please select at least one seat before confirming.');
      return;
    }

    setConfirming(true);
    try {
      const result = await confirmSeatBooking(eventId, selectedSeatIds);
      setConfirmedBooking(result.booking);
    } catch (err) {
      setActionError(
        err.message || 'Selected seats could not be booked. Refreshing layout.'
      );
      await loadLayout();
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading theatre seating layout..." />;
  }

  if (pageError) {
    return (
      <div className="space-y-4">
        <ErrorMessage message={pageError} />
        <Link
          to={`/events/${eventId}`}
          className="inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to event details
        </Link>
      </div>
    );
  }

  if (!event) return null;

  if (confirmedBooking) {
    return <BookingConfirmation booking={confirmedBooking} event={event} />;
  }

  const maxLimit = seatConfig?.maxSeatsPerBooking || 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={`/events/${eventId}`}
            className="inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            &larr; Back to event details
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Select Seats — {event.name}
          </h1>
          <p className="text-sm text-slate-600">
            {event.venue} · {formatDateOnly(event.startsAt)} ·{' '}
            {formatTimeOnly(event.startsAt)}
            {summary ? ` · ${summary.availableCount} of ${summary.totalSeats} seats available` : ''}
          </p>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          Please{' '}
          <Link
            to="/login"
            state={{ from: location }}
            className="font-semibold underline"
          >
            log in
          </Link>{' '}
          or{' '}
          <Link
            to="/register"
            state={{ from: location }}
            className="font-semibold underline"
          >
            register
          </Link>{' '}
          to hold seats and complete your booking.
        </div>
      )}

      <SeatCategoryInfo categoryPrices={seatConfig?.categoryPrices} />
      <SeatLegend />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <SeatLayout
            seats={seats}
            selectedSeatIds={selectedSeatIds}
            currentUserId={user?.id}
            disabled={busySeatAction || confirming}
            onToggleSeat={handleToggleSeat}
          />
        </div>

        <div className="space-y-4">
          <SeatSelectionSummary
            selectedSeats={selectedSeats}
            maxSeatsPerBooking={maxLimit}
            holdExpiresAt={holdExpiresAt}
          />
          <BookingSummary
            event={event}
            selectedSeats={selectedSeats}
            confirming={confirming}
            error={actionError}
            onConfirm={handleConfirmBooking}
          />
        </div>
      </div>
    </div>
  );
}
