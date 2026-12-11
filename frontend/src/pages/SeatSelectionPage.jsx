import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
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
  fetchShowtimeSeats,
  holdShowtimeSeats,
  releaseShowtimeSeatHolds,
} from '../services/eventApi.js';
import { confirmSeatBooking } from '../services/bookingApi.js';
import { formatDateOnly, formatTimeOnly } from '../utils/formatters.js';

export default function SeatSelectionPage() {
  const { showtimeId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const rawTickets = Number(
    searchParams.get('tickets') || location.state?.requestedQuantity || 1
  );
  const requestedQuantity =
    Number.isInteger(rawTickets) && rawTickets >= 1 && rawTickets <= 20
      ? rawTickets
      : 1;

  const [event, setEvent] = useState(null);
  const [showtime, setShowtime] = useState(null);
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
      const data = await fetchShowtimeSeats(showtimeId);
      setEvent(data.event);
      setShowtime(data.showtime);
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
  }, [showtimeId, user?.id]);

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

    if (!isAlreadySelected && selectedSeatIds.length >= requestedQuantity) {
      setActionError(
        `You requested ${requestedQuantity} ticket(s). Deselect a seat first to replace it.`
      );
      return;
    }

    setBusySeatAction(true);
    try {
      if (isAlreadySelected) {
        await releaseShowtimeSeatHolds(showtimeId, [seat._id]);
        setSelectedSeatIds((prev) => prev.filter((id) => id !== seat._id));
        setSeats((prev) =>
          prev.map((s) =>
            s._id === seat._id
              ? { ...s, status: 'available', heldBy: null, holdExpiresAt: null }
              : s
          )
        );
      } else {
        const res = await holdShowtimeSeats(showtimeId, [seat._id]);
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
    if (selectedSeatIds.length !== requestedQuantity) {
      setActionError(
        `Please select exactly ${requestedQuantity} seat(s) before confirming.`
      );
      return;
    }

    setConfirming(true);
    try {
      const result = await confirmSeatBooking({
        showtimeId,
        seatIds: selectedSeatIds,
        requestedQuantity,
      });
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
          to="/"
          className="inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          &larr; Back to events
        </Link>
      </div>
    );
  }

  if (!event || !showtime) return null;

  if (confirmedBooking) {
    return (
      <BookingConfirmation
        booking={confirmedBooking}
        event={event}
        showtime={showtime}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={`/events/${event._id}`}
            className="inline-flex items-center text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            &larr; Back to event details
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Select Seats — {event.name}
          </h1>
          <p className="text-sm text-slate-600">
            {showtime.theatreName || event.venue}
            {showtime.theatreLocation ? ` (${showtime.theatreLocation})` : ''} ·{' '}
            {formatDateOnly(showtime.startsAt)} ·{' '}
            {formatTimeOnly(showtime.startsAt)}
            {summary
              ? ` · ${summary.availableCount} of ${summary.totalSeats} seats available`
              : ''}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800">
          Select {requestedQuantity} seat{requestedQuantity === 1 ? '' : 's'}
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

      <SeatCategoryInfo categoryPrices={showtime.seatConfig?.categoryPrices} />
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
            requestedQuantity={requestedQuantity}
            holdExpiresAt={holdExpiresAt}
          />
          <BookingSummary
            event={event}
            showtime={showtime}
            selectedSeats={selectedSeats}
            requestedQuantity={requestedQuantity}
            confirming={confirming}
            error={actionError}
            onConfirm={handleConfirmBooking}
          />
        </div>
      </div>
    </div>
  );
}
