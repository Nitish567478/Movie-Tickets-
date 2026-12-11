import SeatButton from './SeatButton.jsx';

export default function SeatRow({
  rowLabel,
  seats,
  selectedSeatIds,
  currentUserId,
  allowBlockedToggle = false,
  disabled,
  onToggleSeat,
  onHoverSeat,
}) {
  const leftSeats = seats.filter((s) => s.section === 'left');
  const middleSeats = seats.filter((s) => s.section === 'middle');
  const rightSeats = seats.filter((s) => s.section === 'right');

  const renderGroup = (groupSeats) =>
    groupSeats.map((seat) => {
      const isSelected = selectedSeatIds.includes(seat._id);
      const isHeldByOther =
        seat.status === 'held' &&
        !isSelected &&
        seat.heldBy !== currentUserId;

      return (
        <SeatButton
          key={seat._id}
          seat={seat}
          isSelected={isSelected}
          isHeldByOther={isHeldByOther}
          allowBlockedToggle={allowBlockedToggle}
          disabled={disabled}
          onToggle={onToggleSeat}
          onHoverSeat={onHoverSeat}
        />
      );
    });

  return (
    <div className="flex items-center justify-center gap-3 sm:gap-6">
      <span className="w-6 text-center text-xs font-bold text-slate-500">
        {rowLabel}
      </span>

      <div className="flex items-center gap-4 sm:gap-8">
        {leftSeats.length > 0 && (
          <div
            className="flex items-center gap-1.5"
            aria-label={`Row ${rowLabel} left section`}
          >
            {renderGroup(leftSeats)}
          </div>
        )}
        <div
          className="flex items-center gap-1.5"
          aria-label={`Row ${rowLabel} middle section`}
        >
          {renderGroup(middleSeats)}
        </div>
        {rightSeats.length > 0 && (
          <div
            className="flex items-center gap-1.5"
            aria-label={`Row ${rowLabel} right section`}
          >
            {renderGroup(rightSeats)}
          </div>
        )}
      </div>

      <span className="w-6 text-center text-xs font-bold text-slate-500">
        {rowLabel}
      </span>
    </div>
  );
}
