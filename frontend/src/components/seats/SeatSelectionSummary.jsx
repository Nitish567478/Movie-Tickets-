import { formatCurrency, formatTimeOnly } from '../../utils/formatters.js';

export default function SeatSelectionSummary({
  selectedSeats,
  requestedQuantity,
  holdExpiresAt,
}) {
  const subtotal = selectedSeats.reduce(
    (sum, s) => sum + Number(s.price || 0),
    0
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Selected Seats</h2>
        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
          {selectedSeats.length} / {requestedQuantity} seats selected
        </span>
      </div>

      {selectedSeats.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          Select {requestedQuantity} available green seat(s) individually on
          the seating layout.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {selectedSeats.map((seat) => (
            <li
              key={seat._id}
              className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5"
            >
              <span>
                {seat.seatNumber} -{' '}
                <span className="capitalize">{seat.category}</span> -{' '}
                {formatCurrency(seat.price)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {holdExpiresAt && selectedSeats.length > 0 && (
        <p className="mt-3 text-xs font-medium text-amber-700">
          Temporary hold active until {formatTimeOnly(holdExpiresAt)}.
        </p>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
        <span className="text-slate-600">Seats Subtotal</span>
        <span className="font-bold text-slate-900">
          {formatCurrency(subtotal)}
        </span>
      </div>
    </div>
  );
}
