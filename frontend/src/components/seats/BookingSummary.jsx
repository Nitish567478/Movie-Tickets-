import {
  formatCurrency,
  formatDateOnly,
  formatTimeOnly,
} from '../../utils/formatters.js';
import ErrorMessage from '../ErrorMessage.jsx';

export default function BookingSummary({
  event,
  showtime,
  selectedSeats,
  requestedQuantity,
  confirming,
  error,
  onConfirm,
}) {
  const subtotal = selectedSeats.reduce(
    (sum, s) => sum + Number(s.price || 0),
    0
  );
  const charges = Number(event.convenienceFee || 0);
  const totalAmount = subtotal + charges;
  const isComplete = selectedSeats.length === requestedQuantity;

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="text-base font-bold text-slate-900">Booking Summary</h2>

      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Event</dt>
          <dd className="text-right font-semibold text-slate-900">
            {event.name}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Theatre</dt>
          <dd className="text-right font-medium text-slate-800">
            {showtime?.theatreName || event.venue}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Date</dt>
          <dd className="text-right font-medium text-slate-800">
            {formatDateOnly(showtime?.startsAt || event.startsAt)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Showtime</dt>
          <dd className="text-right font-medium text-slate-800">
            {formatTimeOnly(showtime?.startsAt || event.startsAt)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Seats</dt>
          <dd className="text-right font-medium text-slate-900">
            {selectedSeats.length > 0
              ? selectedSeats.map((s) => s.seatNumber).join(', ')
              : 'None selected'}
          </dd>
        </div>
        <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
          <dt className="text-slate-600">
            Subtotal ({selectedSeats.length} / {requestedQuantity} seats)
          </dt>
          <dd className="font-medium text-slate-900">
            {formatCurrency(subtotal)}
          </dd>
        </div>
        {charges > 0 && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-600">Convenience Charges</dt>
            <dd className="font-medium text-slate-900">
              {formatCurrency(charges)}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-2 border-t border-slate-100 pt-2">
          <dt className="font-semibold text-slate-800">Final Amount</dt>
          <dd
            data-testid="total-booking-amount"
            className="text-base font-bold text-indigo-700"
          >
            {formatCurrency(totalAmount)}
          </dd>
        </div>
      </dl>

      <ErrorMessage message={error} />

      <button
        type="button"
        disabled={!isComplete || confirming}
        onClick={onConfirm}
        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 focus:outline-2 focus:outline-offset-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {confirming ? 'Confirming Booking...' : 'Confirm & Book Tickets'}
      </button>
    </div>
  );
}
