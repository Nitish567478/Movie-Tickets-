import { formatCurrency } from '../../utils/formatters.js';

export default function SeatButton({
  seat,
  isSelected,
  isHeldByOther,
  allowBlockedToggle = false,
  disabled,
  onToggle,
  onHoverSeat,
}) {
  const isBooked = seat.status === 'booked';
  const isBlocked = seat.status === 'blocked';
  const isDisabled =
    disabled ||
    isBooked ||
    isHeldByOther ||
    (isBlocked && !allowBlockedToggle);

  let statusLabel = 'available';
  let stateClass =
    'border-emerald-500 bg-emerald-100 text-emerald-900 hover:bg-emerald-200';

  if (isBooked) {
    statusLabel = 'booked';
    stateClass =
      'cursor-not-allowed border-rose-700 bg-rose-500 text-white opacity-90';
  } else if (isBlocked) {
    statusLabel = 'blocked';
    stateClass = allowBlockedToggle
      ? 'border-slate-500 bg-slate-300 text-slate-800 hover:bg-slate-400'
      : 'cursor-not-allowed border-slate-400 bg-slate-300 text-slate-600 opacity-85';
  } else if (isSelected) {
    statusLabel = 'selected';
    stateClass =
      'border-blue-700 bg-blue-600 text-white shadow-xs hover:bg-blue-700';
  } else if (isHeldByOther) {
    statusLabel = 'temporarily held';
    stateClass =
      'cursor-not-allowed border-amber-600 bg-amber-400 text-amber-950 opacity-90';
  }

  const tooltip = `Seat ${seat.seatNumber} • ${seat.category} • ${formatCurrency(
    seat.price
  )} • ${statusLabel}`;

  return (
    <button
      type="button"
      disabled={isDisabled}
      title={tooltip}
      aria-label={`Seat ${seat.seatNumber}, ${seat.category}, ${formatCurrency(
        seat.price
      )}, ${statusLabel}`}
      aria-pressed={isSelected}
      onClick={() => onToggle(seat)}
      onMouseEnter={() => onHoverSeat?.(seat, statusLabel)}
      onFocus={() => onHoverSeat?.(seat, statusLabel)}
      className={`flex h-9 w-9 items-center justify-center rounded-md border text-xs font-semibold transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600 sm:h-10 sm:w-10 ${stateClass}`}
    >
      {seat.seatNumber}
    </button>
  );
}
