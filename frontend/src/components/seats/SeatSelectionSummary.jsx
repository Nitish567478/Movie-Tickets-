import { formatCurrency, formatTimeOnly } from '../../utils/formatters.js';

export default function SeatSelectionSummary({
  selectedSeats,
  maxSeatsPerBooking,
  holdExpiresAt,
}) {
  const totalAmount = selectedSeats.reduce(
    (sum, s) => sum + Number(s.price || 0),
    0
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Selected Seats</h2>
        <span className="text-xs text-slate-500">
          Max {maxSeatsPerBooking} per booking
        </span>
      </div>

      {selectedSeats.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          Click available green seats on the seating chart to select them.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
          {selectedSeats.map((seat) => (
            <li
              key={seat._id}
              className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5"
            >
              <span>
                {seat.seatNumber} - {seat.category} - {formatCurrency(seat.price)}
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

      <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-600">Total Seats</span>
          <span
            data-testid="total-seats-count"
            className="font-semibold text-slate-900"
          >
            {selectedSeats.length}
          </span>
        </div>
        <div className="flex items-center justify-between text-base">
          <span className="font-semibold text-slate-800">Total Amount</span>
          <span
            data-testid="total-booking-amount"
            className="font-bold text-indigo-700"
          >
            {formatCurrency(totalAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}
