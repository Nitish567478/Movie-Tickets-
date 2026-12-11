import { useEffect, useState } from 'react';
import SeatLayout from '../seats/SeatLayout.jsx';
import SeatLegend from '../seats/SeatLegend.jsx';
import LoadingState from '../LoadingState.jsx';
import { formatDateTime } from '../../utils/formatters.js';

export default function AdminSeatManagementPanel({
  seatData,
  loading,
  onSelectFilter,
  onToggleBlockSeat,
  onSaveLayout,
  onSavePricing,
}) {
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedShowtimeId, setSelectedShowtimeId] = useState('');
  const [saving, setSaving] = useState(false);

  const [layoutForm, setLayoutForm] = useState({
    rows: 8,
    seatsPerRow: 10,
    left: 2,
    middle: 6,
    right: 2,
    premiumRows: 'H',
    front: 150,
    middlePrice: 250,
    back: 200,
    corner: 180,
    premium: 350,
    maxSeatsPerBooking: 10,
    holdDurationMinutes: 5,
  });

  const activeShowtime = seatData?.selectedShowtime;

  useEffect(() => {
    if (!activeShowtime) return;
    setSelectedShowtimeId(activeShowtime._id);
    const cfg = activeShowtime.seatConfig || {};
    setLayoutForm({
      rows: cfg.rows ?? 8,
      seatsPerRow: cfg.seatsPerRow ?? 10,
      left: cfg.sections?.left ?? 2,
      middle: cfg.sections?.middle ?? 6,
      right: cfg.sections?.right ?? 2,
      premiumRows: (cfg.premiumRows || []).join(','),
      front: cfg.categoryPrices?.front ?? 150,
      middlePrice: cfg.categoryPrices?.middle ?? 250,
      back: cfg.categoryPrices?.back ?? 200,
      corner: cfg.categoryPrices?.corner ?? 180,
      premium: cfg.categoryPrices?.premium ?? 350,
      maxSeatsPerBooking: cfg.maxSeatsPerBooking ?? 10,
      holdDurationMinutes: cfg.holdDurationMinutes ?? 5,
    });
  }, [activeShowtime]);

  const handleEventChange = (e) => {
    const nextEventId = e.target.value;
    setSelectedEventId(nextEventId);
    setSelectedShowtimeId('');
    onSelectFilter({ eventId: nextEventId, showtimeId: '' });
  };

  const handleShowtimeChange = (e) => {
    const nextShowtimeId = e.target.value;
    setSelectedShowtimeId(nextShowtimeId);
    onSelectFilter({ eventId: selectedEventId, showtimeId: nextShowtimeId });
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setLayoutForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmitLayout = async (e) => {
    e.preventDefault();
    if (!activeShowtime) return;
    setSaving(true);
    try {
      const premiumRows = layoutForm.premiumRows
        .split(',')
        .map((r) => r.trim().toUpperCase())
        .filter(Boolean);
      await onSaveLayout(activeShowtime._id, {
        rows: Number(layoutForm.rows),
        seatsPerRow: Number(layoutForm.seatsPerRow),
        sections: {
          left: Number(layoutForm.left),
          middle: Number(layoutForm.middle),
          right: Number(layoutForm.right),
        },
        premiumRows,
        categoryPrices: {
          front: Number(layoutForm.front),
          middle: Number(layoutForm.middlePrice),
          back: Number(layoutForm.back),
          corner: Number(layoutForm.corner),
          premium: Number(layoutForm.premium),
        },
        maxSeatsPerBooking: Number(layoutForm.maxSeatsPerBooking),
        holdDurationMinutes: Number(layoutForm.holdDurationMinutes),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePricesOnly = async () => {
    if (!activeShowtime) return;
    setSaving(true);
    try {
      await onSavePricing(activeShowtime._id, {
        front: Number(layoutForm.front),
        middle: Number(layoutForm.middlePrice),
        back: Number(layoutForm.back),
        corner: Number(layoutForm.corner),
        premium: Number(layoutForm.premium),
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading && !seatData) {
    return <LoadingState message="Loading theatre seating layouts..." />;
  }

  const events = seatData?.events || [];
  const showtimes = seatData?.showtimes || [];
  const seats = seatData?.seats || [];
  const summary = seatData?.summary || {
    totalSeats: 0,
    availableCount: 0,
    heldCount: 0,
    bookedCount: 0,
    blockedCount: 0,
  };
  const auditLogs = seatData?.auditLogs || [];
  const occupancyPct =
    summary.totalSeats > 0
      ? Math.round((summary.bookedCount / summary.totalSeats) * 1000) / 10
      : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-lg font-semibold text-slate-900">
          Theatre Seat Allocation &amp; Blocking
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Click an available (green) seat to block it, or click a blocked (grey)
          seat to unblock it. Booked and actively held seats cannot be overwritten.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="admin-seat-event"
              className="block text-xs font-semibold uppercase text-slate-600"
            >
              Filter by Event
            </label>
            <select
              id="admin-seat-event"
              value={selectedEventId}
              onChange={handleEventChange}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All events</option>
              {events.map((ev) => (
                <option key={ev._id} value={ev._id}>
                  {ev.eventCode} — {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-seat-showtime"
              className="block text-xs font-semibold uppercase text-slate-600"
            >
              Select Showtime
            </label>
            <select
              id="admin-seat-showtime"
              value={selectedShowtimeId}
              onChange={handleShowtimeChange}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {showtimes.map((st) => (
                <option key={st._id} value={st._id}>
                  {st.event?.name || 'Event'} — {st.theatreName} (
                  {formatDateTime(st.startsAt)})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
          <div className="rounded-lg bg-slate-50 p-2.5 text-center">
            <p className="text-[11px] text-slate-500">Capacity</p>
            <p className="text-lg font-bold text-slate-900">
              {summary.totalSeats}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-50 p-2.5 text-center">
            <p className="text-[11px] text-emerald-700">Available</p>
            <p className="text-lg font-bold text-emerald-800">
              {summary.availableCount}
            </p>
          </div>
          <div className="rounded-lg bg-rose-50 p-2.5 text-center">
            <p className="text-[11px] text-rose-700">Booked</p>
            <p className="text-lg font-bold text-rose-800">
              {summary.bookedCount}
            </p>
          </div>
          <div className="rounded-lg bg-amber-50 p-2.5 text-center">
            <p className="text-[11px] text-amber-700">Held</p>
            <p className="text-lg font-bold text-amber-800">
              {summary.heldCount}
            </p>
          </div>
          <div className="rounded-lg bg-slate-200 p-2.5 text-center">
            <p className="text-[11px] text-slate-700">Blocked</p>
            <p className="text-lg font-bold text-slate-900">
              {summary.blockedCount}
            </p>
          </div>
          <div className="rounded-lg bg-indigo-50 p-2.5 text-center">
            <p className="text-[11px] text-indigo-700">Occupancy</p>
            <p className="text-lg font-bold text-indigo-800">{occupancyPct}%</p>
          </div>
        </div>
      </div>

      <SeatLegend />

      {seats.length > 0 && (
        <SeatLayout
          seats={seats}
          selectedSeatIds={[]}
          allowBlockedToggle
          disabled={saving}
          onToggleSeat={onToggleBlockSeat}
        />
      )}

      {activeShowtime && (
        <form
          onSubmit={handleSubmitLayout}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h3 className="text-base font-semibold text-slate-900">
            Configure Layout &amp; Category Pricing
          </h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label
                htmlFor="cfg-rows"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Rows
              </label>
              <input
                id="cfg-rows"
                name="rows"
                type="number"
                min="1"
                max="20"
                value={layoutForm.rows}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-seatsPerRow"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Seats / Row
              </label>
              <input
                id="cfg-seatsPerRow"
                name="seatsPerRow"
                type="number"
                min="3"
                max="26"
                value={layoutForm.seatsPerRow}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-premiumRows"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Premium Rows
              </label>
              <input
                id="cfg-premiumRows"
                name="premiumRows"
                type="text"
                placeholder="H"
                value={layoutForm.premiumRows}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-holdMinutes"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Hold (mins)
              </label>
              <input
                id="cfg-holdMinutes"
                name="holdDurationMinutes"
                type="number"
                min="1"
                max="30"
                value={layoutForm.holdDurationMinutes}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="cfg-left"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Left Section
              </label>
              <input
                id="cfg-left"
                name="left"
                type="number"
                min="0"
                value={layoutForm.left}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-middle"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Middle Section
              </label>
              <input
                id="cfg-middle"
                name="middle"
                type="number"
                min="1"
                value={layoutForm.middle}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-right"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Right Section
              </label>
              <input
                id="cfg-right"
                name="right"
                type="number"
                min="0"
                value={layoutForm.right}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label
                htmlFor="cfg-frontPrice"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Front Price (₹)
              </label>
              <input
                id="cfg-frontPrice"
                name="front"
                type="number"
                min="0"
                value={layoutForm.front}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-middlePrice"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Middle Price (₹)
              </label>
              <input
                id="cfg-middlePrice"
                name="middlePrice"
                type="number"
                min="0"
                value={layoutForm.middlePrice}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-backPrice"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Back Price (₹)
              </label>
              <input
                id="cfg-backPrice"
                name="back"
                type="number"
                min="0"
                value={layoutForm.back}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-cornerPrice"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Corner Price (₹)
              </label>
              <input
                id="cfg-cornerPrice"
                name="corner"
                type="number"
                min="0"
                value={layoutForm.corner}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cfg-premiumPrice"
                className="block text-xs font-semibold uppercase text-slate-600"
              >
                Premium Price (₹)
              </label>
              <input
                id="cfg-premiumPrice"
                name="premium"
                type="number"
                min="0"
                value={layoutForm.premium}
                onChange={handleFieldChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              Save Layout &amp; Pricing
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleUpdatePricesOnly}
              className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
            >
              Update Future Prices Only
            </button>
          </div>
        </form>
      )}

      {auditLogs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="mb-3 text-base font-semibold text-slate-900">
            Admin Seat &amp; Pricing Audit Log
          </h3>
          <ul className="space-y-2 text-xs">
            {auditLogs.map((log) => (
              <li
                key={log._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
              >
                <span>
                  <strong className="font-mono text-indigo-700">
                    {log.action}
                  </strong>{' '}
                  by {log.actor?.name || 'Admin'} ({log.targetType}:{' '}
                  {log.targetId})
                </span>
                <span className="text-slate-500">
                  {formatDateTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
