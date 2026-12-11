import { Link } from 'react-router-dom';
import { formatCurrency } from '../../utils/formatters.js';

export default function BookingConfirmation({ booking, event }) {
  return (
    <div
      role="status"
      className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
        Confirmed
      </div>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">
        Booking Confirmed!
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Booking reference: <span className="font-mono font-semibold">{booking._id}</span>
      </p>

      <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm">
        <p className="font-semibold text-slate-900">{event.name}</p>
        <p className="text-slate-600">{event.venue}</p>

        {booking.seats && booking.seats.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-slate-200 pt-3">
            {booking.seats.map((seat) => (
              <li
                key={seat.seatNumber}
                className="flex items-center justify-between text-slate-700"
              >
                <span>
                  Seat {seat.seatNumber} ({seat.category})
                </span>
                <span className="font-medium">
                  {formatCurrency(seat.priceAtBooking)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
          <span>Total Amount</span>
          <span>{formatCurrency(booking.totalPrice)}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/bookings"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          View My Bookings
        </Link>
        <Link
          to="/"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Browse More Events
        </Link>
      </div>
    </div>
  );
}
