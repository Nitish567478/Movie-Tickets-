import { useState } from 'react';
import LoadingState from '../LoadingState.jsx';
import { formatDateTime } from '../../utils/formatters.js';

function Metric({ label, value, detail }) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <strong className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
        {value ?? 0}
      </strong>
      {detail && (
        <span className="mt-1.5 text-xs text-slate-500">{detail}</span>
      )}
    </article>
  );
}

function BookingTrendChart({ items = [], valueKey = 'tickets', unit = 'tickets', emptyText }) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  if (!items.length) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center text-sm text-slate-500">
        {emptyText}
      </p>
    );
  }

  const pointsData = items.map((item, idx) => ({
    index: idx,
    label: item.label || `#${idx + 1}`,
    value: Number(item[valueKey] || item.bookings || 0),
    bookings: item.bookings ?? 0,
  }));

  const maxValue = Math.max(1, ...pointsData.map((d) => d.value));
  const width = 560;
  const height = 210;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = pointsData.map((d, idx) => {
    const x =
      pointsData.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (pointsData.length - 1)) * plotW;
    const y = padTop + plotH - (d.value / maxValue) * plotH;
    return { ...d, x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          padTop + plotH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const activePoint = hoveredIndex !== null ? coords[hoveredIndex] : null;
  const yTicks = [0, 0.5, 1].map((ratio) => ({
    ratio,
    val: Math.round(maxValue * ratio),
    y: padTop + plotH - ratio * plotH,
  }));

  return (
    <div className="space-y-2">
      <div className="flex min-h-[24px] items-center justify-between text-xs text-slate-500">
        <span>Peak: {maxValue} {unit}</span>
        {activePoint ? (
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
            {activePoint.label}: {activePoint.value} {unit} ({activePoint.bookings} bookings)
          </span>
        ) : (
          <span>Hover over points to inspect values</span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full min-w-[360px] select-none overflow-visible"
          role="img"
          aria-label="Booking volume trend line chart"
        >
          <defs>
            <linearGradient id="bookingAreaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid & Y-axis labels */}
          {yTicks.map((tick) => (
            <g key={tick.ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="#e2e8f0"
                strokeDasharray={tick.ratio === 0 ? undefined : '4 4'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {tick.val}
              </text>
            </g>
          ))}

          {/* Area & Line */}
          {areaPath && <path d={areaPath} fill="url(#bookingAreaGradient)" />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#4f46e5"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X-axis Labels */}
          {coords.map((pt, idx) => {
            const isHovered = hoveredIndex === idx;
            const showLabel =
              coords.length <= 8 ||
              idx === 0 ||
              idx === coords.length - 1 ||
              idx % Math.ceil(coords.length / 6) === 0;

            return (
              <g
                key={`${pt.label}-${idx}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4}
                  fill={isHovered ? '#4338ca' : '#4f46e5'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-medium"
                  >
                    {pt.label.length > 10 ? `${pt.label.slice(0, 9)}…` : pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function StatusDonutChart({ confirmed = 0, cancelled = 0, confirmedPercentage = 0 }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const confirmedDash = (confirmedPercentage / 100) * circumference;

  return (
    <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 104 104"
          className="h-28 w-28 -rotate-90"
          role="img"
          aria-label={`Confirmed ${confirmedPercentage} percent, cancelled ${
            100 - confirmedPercentage
          } percent`}
        >
          <circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            stroke="#ffe4e6"
            strokeWidth="12"
          />
          <circle
            cx="52"
            cy="52"
            r={radius}
            fill="none"
            stroke="#10b981"
            strokeWidth="12"
            strokeDasharray={`${confirmedDash.toFixed(1)} ${circumference.toFixed(1)}`}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold text-slate-900">
            {confirmedPercentage}%
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Confirmed
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 text-sm">
        <div className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3 py-2">
          <span className="inline-flex items-center gap-2 font-medium text-emerald-800">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Confirmed bookings
          </span>
          <strong className="font-semibold text-emerald-900">{confirmed}</strong>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-rose-50/70 px-3 py-2">
          <span className="inline-flex items-center gap-2 font-medium text-rose-800">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Cancelled bookings
          </span>
          <strong className="font-semibold text-rose-900">{cancelled}</strong>
        </div>
      </div>
    </div>
  );
}

function BarListItems({ items, valueKey, unit, emptyText, showBookings = false }) {
  const maxValue = Math.max(
    1,
    ...items.map((item) => Number(item[valueKey] || item.bookings || 0))
  );

  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center text-sm text-slate-500">
        {emptyText}
      </p>
    );
  }

  return (
    <ul className="space-y-4">
      {items.map((item) => {
        const value = Number(item[valueKey] || item.bookings || 0);
        const widthPct = Math.min(100, Math.max(0, (value / maxValue) * 100));

        return (
          <li key={item.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium text-slate-700">
                {item.label}
              </span>
              <strong className="shrink-0 text-xs font-semibold text-slate-900">
                {showBookings
                  ? `${item.bookings ?? 0} bookings · ${value} ${unit}`
                  : `${value} ${unit}`}
              </strong>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
              role="img"
              aria-label={`${item.label}: ${value} ${unit}`}
            >
              <span
                className="block h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function BarList({ title, items, valueKey, unit, emptyText }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-4 text-base font-semibold text-slate-900">{title}</h3>
      <BarListItems
        items={items}
        valueKey={valueKey}
        unit={unit}
        emptyText={emptyText}
      />
    </section>
  );
}

export default function AdminAnalyticsPanel({
  analytics,
  loading = false,
  onFilter,
}) {
  const [period, setPeriod] = useState('daily');
  const [viewMode, setViewMode] = useState('chart');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  if (loading && !analytics) {
    return <LoadingState message="Loading platform analytics..." />;
  }
  if (!analytics) {
    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-center text-sm text-slate-500">
          Analytics are unavailable. Try loading this workspace again.
        </p>
      </section>
    );
  }

  const {
    stats = {},
    dailyBookings = [],
    weeklyBookings = [],
    monthlyBookings = [],
    movieWiseBookings = [],
    occupancyByShowtime = [],
    statusDistribution = { confirmed: 0, cancelled: 0 },
    userGrowth = [],
    mostActiveUsers = [],
  } = analytics;

  const bookingPeriods = {
    daily: dailyBookings,
    weekly: weeklyBookings,
    monthly: monthlyBookings,
  };
  const periodItems = bookingPeriods[period] || [];
  const totalStatuses =
    (statusDistribution.confirmed || 0) +
    (statusDistribution.cancelled || 0);
  const confirmedPercentage = totalStatuses
    ? Math.round((statusDistribution.confirmed / totalStatuses) * 100)
    : 0;

  const handleFilter = (event) => {
    event.preventDefault();
    const filters = {};
    if (fromDate) {
      filters.fromDate = new Date(`${fromDate}T00:00:00`).toISOString();
    }
    if (toDate) {
      filters.toDate = new Date(`${toDate}T23:59:59.999`).toISOString();
    }
    onFilter(filters);
  };

  const handleReset = () => {
    setFromDate('');
    setToDate('');
    onFilter({});
  };

  return (
    <div className="space-y-6">
      {/* Date Range Filter Bar */}
      <form
        className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
        onSubmit={handleFilter}
      >
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="analytics-from-date"
            className="text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            From
          </label>
          <input
            id="analytics-from-date"
            type="date"
            value={fromDate}
            max={toDate || undefined}
            onChange={(event) => setFromDate(event.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="analytics-to-date"
            className="text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            To
          </label>
          <input
            id="analytics-to-date"
            type="date"
            value={toDate}
            min={fromDate || undefined}
            onChange={(event) => setToDate(event.target.value)}
            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-2.5 sm:col-span-2 lg:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Updating…' : 'Apply date range'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500/20"
          >
            Reset
          </button>
        </div>
      </form>

      {loading && <LoadingState message="Updating analytics..." />}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Total events" value={stats.totalEvents} />
        <Metric label="Upcoming events" value={stats.upcomingEvents} />
        <Metric label="Total users" value={stats.totalUsers} />
        <Metric label="Active accounts" value={stats.activeUsers} />
        <Metric label="Inactive accounts" value={stats.inactiveUsers} />
        <Metric
          label="New registrations"
          value={stats.newRegistrations}
          detail="In selected date range"
        />
        <Metric label="Total bookings" value={stats.totalBookings} />
        <Metric label="Tickets booked" value={stats.totalTicketsSold} />
        <Metric
          label="Seat occupancy"
          value={`${stats.seatOccupancyPct || 0}%`}
        />
      </div>

      {/* Analytics Panels Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Booking Volume by Period (Line/Area Chart + Bar List Toggle) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Booking activity
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-slate-900">
                Booking volume by {period}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
                aria-label="Booking period"
              >
                {Object.keys(bookingPeriods).map((value) => {
                  const isActive = period === value;
                  return (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={isActive}
                      onClick={() => setPeriod(value)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>

              <div
                className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
                aria-label="Visualization mode"
              >
                {['chart', 'bars'].map((mode) => {
                  const isActive = viewMode === mode;
                  return (
                    <button
                      type="button"
                      key={mode}
                      aria-pressed={isActive}
                      onClick={() => setViewMode(mode)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                        isActive
                          ? 'bg-white text-indigo-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {viewMode === 'chart' ? (
            <BookingTrendChart
              items={periodItems}
              valueKey="tickets"
              unit="tickets"
              emptyText="No bookings in this period."
            />
          ) : (
            <BarListItems
              items={periodItems}
              valueKey="tickets"
              unit="tickets"
              emptyText="No bookings in this period."
              showBookings
            />
          )}
        </section>

        {/* Booking Status Breakdown (Donut Chart) */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Booking outcomes
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-slate-900">
              Booking status
            </h3>

            <StatusDonutChart
              confirmed={statusDistribution.confirmed || 0}
              cancelled={statusDistribution.cancelled || 0}
              confirmedPercentage={confirmedPercentage}
            />
          </div>

          <p className="mt-4 text-xs text-slate-500">
            {confirmedPercentage}% confirmed in the selected range
          </p>
        </section>

        {/* User Registrations */}
        <BarList
          title="User registrations over time"
          items={userGrowth}
          valueKey="registrations"
          unit="users"
          emptyText="No registrations in this date range."
        />

        {/* Most Active Users Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-base font-semibold text-slate-900">
            Most active users
          </h3>
          {mostActiveUsers.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center text-sm text-slate-500">
              No user bookings in this period.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Bookings</th>
                    <th className="px-4 py-3">Tickets</th>
                    <th className="px-4 py-3">Latest booking</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                  {mostActiveUsers.map((activeUser) => (
                    <tr
                      key={activeUser.userId}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {activeUser.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {activeUser.email}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {activeUser.bookingCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {activeUser.tickets}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(activeUser.lastBookingAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Events by Tickets Booked */}
        <div className="lg:col-span-2">
          <BarList
            title="Events by tickets booked"
            items={movieWiseBookings}
            valueKey="tickets"
            unit="tickets"
            emptyText="No event bookings in this period."
          />
        </div>
      </div>

      {/* Showtime Occupancy Table with Inline Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Inventory performance
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-slate-900">
              Showtime occupancy
            </h3>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {stats.totalTheatreSeats || 0} seats across all showtimes
          </span>
        </div>

        {occupancyByShowtime.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center text-sm text-slate-500">
            No showtimes configured yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Theatre &amp; showtime</th>
                  <th className="px-4 py-3">Capacity</th>
                  <th className="px-4 py-3">Booked / held / blocked</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Occupancy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white text-slate-700">
                {occupancyByShowtime.map((showtime) => {
                  const pct = Math.min(
                    100,
                    Math.max(0, Number(showtime.occupancyPct || 0))
                  );
                  return (
                    <tr
                      key={showtime.showtimeId}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {showtime.eventName}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {showtime.theatreName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatDateTime(showtime.startsAt)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {showtime.totalSeats}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <span className="font-semibold text-emerald-700">
                          {showtime.bookedSeats}
                        </span>{' '}
                        /{' '}
                        <span className="font-semibold text-amber-600">
                          {showtime.heldSeats}
                        </span>{' '}
                        /{' '}
                        <span className="font-semibold text-rose-600">
                          {showtime.blockedSeats}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                        {showtime.availableSeats}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                            <span
                              className="block h-full rounded-full bg-indigo-600 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                            {pct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}