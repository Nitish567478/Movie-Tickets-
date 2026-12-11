import { useState } from 'react';
import SeatRow from './SeatRow.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function SeatLayout({
  seats,
  selectedSeatIds = [],
  currentUserId,
  allowBlockedToggle = false,
  disabled,
  onToggleSeat,
}) {
  const [hoveredInfo, setHoveredInfo] = useState(null);

  const rowsMap = new Map();
  for (const seat of seats) {
    if (!rowsMap.has(seat.row)) {
      rowsMap.set(seat.row, []);
    }
    rowsMap.get(seat.row).push(seat);
  }

  const rowEntries = Array.from(rowsMap.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <div className="mx-auto mb-6 max-w-xl text-center">
        <div className="mx-auto h-3 w-4/5 rounded-t-full bg-gradient-to-r from-indigo-400 via-indigo-600 to-indigo-400 shadow-xs" />
        <p className="mt-2 text-xs font-bold tracking-[0.35em] text-slate-500 uppercase">
          SCREEN
        </p>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-full space-y-2.5">
          <div className="mb-3 flex items-center justify-center gap-10 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Left</span>
            <span>Middle</span>
            <span>Right</span>
          </div>

          {rowEntries.map(([rowLabel, rowSeats]) => (
            <SeatRow
              key={rowLabel}
              rowLabel={rowLabel}
              seats={[...rowSeats].sort((a, b) => a.column - b.column)}
              selectedSeatIds={selectedSeatIds}
              currentUserId={currentUserId}
              allowBlockedToggle={allowBlockedToggle}
              disabled={disabled}
              onToggleSeat={onToggleSeat}
              onHoverSeat={(seat, statusLabel) =>
                setHoveredInfo({ seat, statusLabel })
              }
            />
          ))}
        </div>
      </div>

      <div
        className="mt-5 flex min-h-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
        aria-live="polite"
      >
        {hoveredInfo ? (
          <span>
            <strong className="font-semibold text-slate-900">
              Seat {hoveredInfo.seat.seatNumber}
            </strong>{' '}
            · <span className="capitalize">{hoveredInfo.seat.category}</span> ·{' '}
            {formatCurrency(hoveredInfo.seat.price)} ·{' '}
            <span className="capitalize">{hoveredInfo.statusLabel}</span>
          </span>
        ) : (
          <span className="text-slate-500">
            Hover or focus on any seat to inspect category, price, and status.
          </span>
        )}
      </div>
    </div>
  );
}
