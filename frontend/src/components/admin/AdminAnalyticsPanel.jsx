import { useState } from 'react';
import { formatCurrency, formatDateTime } from '../../utils/formatters.js';

function BarChartList({ title, items, valueKey = 'tickets', emptyText = 'No data yet.' }) {
  const maxVal = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => {
            const val = Number(item[valueKey] || 0);
            const pct = Math.round((val / maxVal) * 100);
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-700">
                    {item.label}
                  </span>
                  <span className="shrink-0 text-slate-600">
                    {val} {valueKey === 'occupancyPct' ? '%' : 'tickets'} (
                    {item.bookings ?? 0} bookings)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-indigo-600 transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminAnalyticsPanel({ analytics }) {
  const [periodTab, setPeriodTab] = useState('daily');

  if (!analytics) return null;
  const {
    stats,
    dailyBookings = [],
    weeklyBookings = [],
    monthlyBookings = [],
    movieWiseBookings = [],
    occupancyByShowtime = [],
    statusDistribution = { confirmed: 0, cancelled: 0 },
  } = analytics;

  const totalStatus =
    (statusDistribution.confirmed || 0) + (statusDistribution.cancelled || 0);
  const confirmedPct =
    totalStatus > 0
      ? Math.round((statusDistribution.confirmed / totalStatus) * 100)
      : 0;

  const periodItems =
    periodTab === 'daily'
      ? dailyBookings
      : periodTab === 'weekly'
        ? weeklyBookings
        : monthlyBookings;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Movies / Showtimes
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {stats.totalMovies} / {stats.totalShowtimes}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-slate-500">
            Theatre Seats
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {stats.totalTheatreSeats}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-emerald-700">
            Available Seats
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-700">
            {stats.availableSeats}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-rose-700">
            Booked Seats
          </p>
          <p className="mt-1 text-xl font-bold text-rose-700">
            {stats.bookedSeats}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-amber-700">
            Held / Blocked
          </p>
          <p className="mt-1 text-xl font-bold text-amber-700">
            {stats.heldSeats} / {stats.blockedSeats}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-indigo-700">
            Seat Occupancy
          </p>
          <p className="mt-1 text-xl font-bold text-indigo-700">
            {stats.seatOccupancyPct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
              Booking Volume ({periodTab})
            </h3>
            <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
              {['daily', 'weekly', 'monthly'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPeriodTab(tab)}
                  className={`rounded-md px-2.5 py-1 capitalize ${
                    periodTab === tab
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            {periodItems.length === 0 ? (
              <p className="text-sm text-slate-500">No bookings recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {periodItems.map((item) => {
                  const maxTickets = Math.max(
                    1,
                    ...periodItems.map((p) => p.tickets || p.bookings || 0)
                  );
                  const val = item.tickets || item.bookings || 0;
                  const pct = Math.round((val / maxTickets) * 100);
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mono font-medium text-slate-700">
                          {item.label}
                        </span>
                        <span className="text-slate-600">
                          {item.bookings} bookings · {item.tickets} tickets ·{' '}
                          {formatCurrency(item.revenue)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-indigo-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
              Booking Status Distribution
            </h3>
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <span>
                  Confirmed: {statusDistribution.confirmed} ({confirmedPct}%)
                </span>
                <span>
                  Cancelled: {statusDistribution.cancelled} (
                  {totalStatus > 0 ? 100 - confirmedPct : 0}%)
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  style={{ width: `${confirmedPct}%` }}
                  className="bg-emerald-500"
                />
                <div
                  style={{
                    width: `${totalStatus > 0 ? 100 - confirmedPct : 0}%`,
                  }}
                  className="bg-rose-400"
                />
              </div>
            </div>
          </div>

          <BarChartList
            title="Movie / Event-wise Bookings"
            items={movieWiseBookings}
            valueKey="tickets"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
          Showtime-wise Occupancy &amp; Bookings
        </h3>
        {occupancyByShowtime.length === 0 ? (
          <p className="text-sm text-slate-500">No showtimes configured yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Theatre &amp; Showtime</th>
                  <th className="py-2 pr-3">Capacity</th>
                  <th className="py-2 pr-3">Booked / Held / Blocked</th>
                  <th className="py-2 pr-3">Available</th>
                  <th className="py-2">Occupancy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {occupancyByShowtime.map((row) => (
                  <tr key={row.showtimeId}>
                    <td className="py-2.5 pr-3 font-medium text-slate-900">
                      {row.eventName}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                      {row.theatreName} · {formatDateTime(row.startsAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{row.totalSeats}</td>
                    <td className="py-2.5 pr-3 text-xs">
                      <span className="text-rose-700">{row.bookedSeats} booked</span>{' '}
                      · <span className="text-amber-700">{row.heldSeats} held</span>{' '}
                      · <span className="text-slate-600">{row.blockedSeats} blocked</span>
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-emerald-700">
                      {row.availableSeats}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{ width: `${row.occupancyPct}%` }}
                            className="h-full bg-indigo-600"
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-700">
                          {row.occupancyPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
