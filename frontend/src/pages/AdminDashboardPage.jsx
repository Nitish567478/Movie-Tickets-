import { useCallback, useEffect, useState } from 'react';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  fetchEventSeats,
  fetchUpcomingEvents,
  updateEvent,
  updateEventSeatLayout,
  updateEventSeatPricing,
} from '../services/eventApi.js';
import {
  formatCurrency,
  formatDateTime,
  toLocalDateTimeInputValue,
} from '../utils/formatters.js';

const EMPTY_FORM = {
  eventCode: '',
  name: '',
  description: '',
  venue: '',
  category: 'movie',
  startsAt: '',
  durationMinutes: '',
  ticketPrice: '0',
  availableSeats: '80',
  imageUrl: '',
};

const DEFAULT_SEAT_MANAGER = {
  rows: 8,
  seatsPerRow: 10,
  left: 2,
  middle: 6,
  right: 2,
  front: 150,
  middlePrice: 250,
  back: 200,
  corner: 180,
  maxSeatsPerBooking: 10,
  holdDurationMinutes: 5,
};

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [seatInputs, setSeatInputs] = useState({});
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [busyEventId, setBusyEventId] = useState(null);

  const [managedEvent, setManagedEvent] = useState(null);
  const [seatSummary, setSeatSummary] = useState(null);
  const [seatManagerForm, setSeatManagerForm] = useState(DEFAULT_SEAT_MANAGER);
  const [seatManagerLoading, setSeatManagerLoading] = useState(false);
  const [seatManagerSaving, setSeatManagerSaving] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchUpcomingEvents({ page: 1, limit: 50 });
      setEvents(data.events || []);
    } catch (err) {
      setError(err.message || 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleEditSelect = (event) => {
    setEditingId(event._id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      description: event.description || '',
      venue: event.venue,
      category: event.category,
      startsAt: toLocalDateTimeInputValue(event.startsAt),
      durationMinutes: event.durationMinutes ? String(event.durationMinutes) : '',
      ticketPrice: String(event.ticketPrice),
      availableSeats: String(event.availableSeats),
      imageUrl: event.imageUrl || '',
    });
    setError('');
    setSuccess('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.startsAt) {
      setError('Event date & time is required.');
      return;
    }

    const parsedDate = new Date(form.startsAt);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date & time.');
      return;
    }

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      description: form.description.trim(),
      venue: form.venue.trim(),
      category: form.category,
      startsAt: parsedDate.toISOString(),
      durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : null,
      ticketPrice: Number(form.ticketPrice),
      availableSeats: Number(form.availableSeats),
      imageUrl: form.imageUrl.trim(),
    };

    setSubmitting(true);
    try {
      if (editingId) {
        const updated = await updateEvent(editingId, payload);
        setEvents((prev) =>
          prev.map((item) => (item._id === editingId ? updated : item))
        );
        setSuccess(`Event ${updated.eventCode} updated.`);
      } else {
        const created = await createEvent(payload);
        setEvents((prev) => [...prev, created]);
        setSuccess(`Event ${created.eventCode} created.`);
      }
      resetForm();
    } catch (err) {
      setError(err.message || 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddSeats = async (eventId) => {
    const raw = seatInputs[eventId];
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    setBusyEventId(eventId);
    setError('');
    setSuccess('');
    try {
      const updated = await addSeatsToEvent(eventId, seats);
      setEvents((prev) =>
        prev.map((item) => (item._id === eventId ? updated : item))
      );
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      setSuccess(`Added ${seats} seat(s) to ${updated.eventCode}.`);
    } catch (err) {
      setError(err.message || 'Unable to add seats.');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleConfirmDelete = async (eventId) => {
    setBusyEventId(eventId);
    setError('');
    setSuccess('');
    try {
      await deleteEvent(eventId);
      setEvents((prev) => prev.filter((item) => item._id !== eventId));
      if (managedEvent?._id === eventId) {
        setManagedEvent(null);
      }
      setPendingDeleteId(null);
      setSuccess('Event deleted successfully.');
    } catch (err) {
      setError(err.message || 'Unable to delete event.');
      setPendingDeleteId(null);
    } finally {
      setBusyEventId(null);
    }
  };

  const handleOpenSeatManager = async (ev) => {
    setError('');
    setSuccess('');
    setManagedEvent(ev);
    setSeatManagerLoading(true);
    try {
      const data = await fetchEventSeats(ev._id);
      const cfg = data.seatConfig || {};
      setSeatSummary(data.summary);
      setSeatManagerForm({
        rows: cfg.rows ?? 8,
        seatsPerRow: cfg.seatsPerRow ?? 10,
        left: cfg.sections?.left ?? 2,
        middle: cfg.sections?.middle ?? 6,
        right: cfg.sections?.right ?? 2,
        front: cfg.categoryPrices?.front ?? ev.ticketPrice ?? 150,
        middlePrice: cfg.categoryPrices?.middle ?? ev.ticketPrice ?? 250,
        back: cfg.categoryPrices?.back ?? ev.ticketPrice ?? 200,
        corner: cfg.categoryPrices?.corner ?? ev.ticketPrice ?? 180,
        maxSeatsPerBooking: cfg.maxSeatsPerBooking ?? 10,
        holdDurationMinutes: cfg.holdDurationMinutes ?? 5,
      });
    } catch (err) {
      setError(err.message || 'Unable to load seat layout for event.');
    } finally {
      setSeatManagerLoading(false);
    }
  };

  const handleSeatManagerChange = (e) => {
    const { name, value } = e.target;
    setSeatManagerForm((prev) => ({ ...prev, [name]: Number(value) }));
  };

  const handleSaveSeatLayout = async (e) => {
    e.preventDefault();
    if (!managedEvent) return;
    setError('');
    setSuccess('');
    setSeatManagerSaving(true);
    try {
      const res = await updateEventSeatLayout(managedEvent._id, {
        rows: Number(seatManagerForm.rows),
        seatsPerRow: Number(seatManagerForm.seatsPerRow),
        sections: {
          left: Number(seatManagerForm.left),
          middle: Number(seatManagerForm.middle),
          right: Number(seatManagerForm.right),
        },
        categoryPrices: {
          front: Number(seatManagerForm.front),
          middle: Number(seatManagerForm.middlePrice),
          back: Number(seatManagerForm.back),
          corner: Number(seatManagerForm.corner),
        },
        maxSeatsPerBooking: Number(seatManagerForm.maxSeatsPerBooking),
        holdDurationMinutes: Number(seatManagerForm.holdDurationMinutes),
      });
      setSeatSummary(res.summary);
      setEvents((prev) =>
        prev.map((item) => (item._id === managedEvent._id ? res.event : item))
      );
      setSuccess(`Updated seating layout for ${managedEvent.eventCode}.`);
    } catch (err) {
      setError(err.message || 'Failed to update seating layout.');
    } finally {
      setSeatManagerSaving(false);
    }
  };

  const handleUpdatePricesOnly = async () => {
    if (!managedEvent) return;
    setError('');
    setSuccess('');
    setSeatManagerSaving(true);
    try {
      const res = await updateEventSeatPricing(managedEvent._id, {
        front: Number(seatManagerForm.front),
        middle: Number(seatManagerForm.middlePrice),
        back: Number(seatManagerForm.back),
        corner: Number(seatManagerForm.corner),
      });
      setSeatSummary(res.summary);
      setEvents((prev) =>
        prev.map((item) => (item._id === managedEvent._id ? res.event : item))
      );
      setSuccess(
        `Updated future category prices for ${managedEvent.eventCode} without altering confirmed bookings.`
      );
    } catch (err) {
      setError(err.message || 'Failed to update category prices.');
    } finally {
      setSeatManagerSaving(false);
    }
  };

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Create, edit, delete events, and configure theatre seat layouts and
          dynamic category pricing.
        </p>
      </div>

      <ErrorMessage message={error} />

      {success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {success}
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Event' : 'Create New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-medium text-slate-600 underline hover:text-slate-900"
            >
              Cancel editing
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="admin-eventCode"
              className="block text-sm font-medium text-slate-700"
            >
              Event Code
            </label>
            <input
              id="admin-eventCode"
              name="eventCode"
              type="text"
              required
              value={form.eventCode}
              onChange={handleFormChange}
              placeholder="MUSIC-2027-001"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-name"
              className="block text-sm font-medium text-slate-700"
            >
              Event Name
            </label>
            <input
              id="admin-name"
              name="name"
              type="text"
              required
              value={form.name}
              onChange={handleFormChange}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-venue"
              className="block text-sm font-medium text-slate-700"
            >
              Venue
            </label>
            <input
              id="admin-venue"
              name="venue"
              type="text"
              required
              value={form.venue}
              onChange={handleFormChange}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="admin-category"
              className="block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="admin-category"
              name="category"
              value={form.category}
              onChange={handleFormChange}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            >
              <option value="movie">Movie</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-startsAt"
              className="block text-sm font-medium text-slate-700"
            >
              Date &amp; Time
            </label>
            <input
              id="admin-startsAt"
              name="startsAt"
              type="datetime-local"
              required
              value={form.startsAt}
              onChange={handleFormChange}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-ticketPrice"
                className="block text-sm font-medium text-slate-700"
              >
                Ticket Price
              </label>
              <input
                id="admin-ticketPrice"
                name="ticketPrice"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.ticketPrice}
                onChange={handleFormChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="admin-availableSeats"
                className="block text-sm font-medium text-slate-700"
              >
                Available Seats
              </label>
              <input
                id="admin-availableSeats"
                name="availableSeats"
                type="number"
                min="0"
                step="1"
                required
                value={form.availableSeats}
                onChange={handleFormChange}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-durationMinutes"
              className="block text-sm font-medium text-slate-700"
            >
              Duration (mins, optional)
            </label>
            <input
              id="admin-durationMinutes"
              name="durationMinutes"
              type="number"
              min="1"
              step="1"
              value={form.durationMinutes}
              onChange={handleFormChange}
              placeholder="140"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="admin-imageUrl"
              className="block text-sm font-medium text-slate-700"
            >
              Poster / Image URL (optional)
            </label>
            <input
              id="admin-imageUrl"
              name="imageUrl"
              type="text"
              value={form.imageUrl}
              onChange={handleFormChange}
              placeholder="/posters/spider-verse.jpg or https://..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="admin-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description (optional)
            </label>
            <textarea
              id="admin-description"
              name="description"
              rows={2}
              value={form.description}
              onChange={handleFormChange}
              placeholder="Short summary of the event or movie screening..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>
        </div>

        <div className="mt-5">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Update Event'
                : 'Create Event'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Upcoming Events Inventory
        </h2>

        {loading ? (
          <LoadingState message="Loading event inventory..." />
        ) : events.length === 0 ? (
          <p className="text-sm text-slate-600">No upcoming events created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 pr-4">Event</th>
                  <th className="py-3 pr-4">Starts At</th>
                  <th className="py-3 pr-4">Base Price</th>
                  <th className="py-3 pr-4">Seats</th>
                  <th className="py-3 pr-4">Add Seats</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev._id} className="align-middle">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                      {ev.eventCode}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="text-xs text-slate-500">
                        {ev.venue} ·{' '}
                        <span className="capitalize">{ev.category}</span>
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {formatDateTime(ev.startsAt)}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {formatCurrency(ev.ticketPrice)}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {ev.availableSeats}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          aria-label={`Add seats for ${ev.eventCode}`}
                          value={seatInputs[ev._id] || ''}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({
                              ...prev,
                              [ev._id]: e.target.value,
                            }))
                          }
                          placeholder="+Seats"
                          className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyEventId === ev._id}
                          onClick={() => handleAddSeats(ev._id)}
                          className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900 disabled:opacity-60"
                        >
                          Add Seats
                        </button>
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      {pendingDeleteId === ev._id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyEventId === ev._id}
                            onClick={() => handleConfirmDelete(ev._id)}
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenSeatManager(ev)}
                            className="rounded-md border border-indigo-300 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                          >
                            Seats &amp; Pricing
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditSelect(ev)}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(ev._id)}
                            className="rounded-md border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {managedEvent && (
        <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Theatre Seat Layout &amp; Pricing — {managedEvent.name}
              </h2>
              <p className="text-xs text-slate-500">
                Configure rows, section sizes, and category prices. Confirmed
                bookings retain their original price snapshot.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setManagedEvent(null)}
              className="text-sm font-medium text-slate-600 underline hover:text-slate-900"
            >
              Close
            </button>
          </div>

          {seatManagerLoading ? (
            <LoadingState message="Loading seat layout stats..." />
          ) : (
            <>
              {seatSummary && (
                <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3 text-center">
                    <p className="text-xs text-slate-500">Total Seats</p>
                    <p className="text-lg font-bold text-slate-900">
                      {seatSummary.totalSeats}
                    </p>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-3 text-center">
                    <p className="text-xs text-emerald-700">Available</p>
                    <p className="text-lg font-bold text-emerald-800">
                      {seatSummary.availableCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-rose-50 p-3 text-center">
                    <p className="text-xs text-rose-700">Booked</p>
                    <p className="text-lg font-bold text-rose-800">
                      {seatSummary.bookedCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3 text-center">
                    <p className="text-xs text-amber-700">Temporarily Held</p>
                    <p className="text-lg font-bold text-amber-800">
                      {seatSummary.heldCount}
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveSeatLayout} className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor="layout-rows"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Rows
                    </label>
                    <input
                      id="layout-rows"
                      name="rows"
                      type="number"
                      min="1"
                      max="20"
                      value={seatManagerForm.rows}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-seatsPerRow"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Seats / Row
                    </label>
                    <input
                      id="layout-seatsPerRow"
                      name="seatsPerRow"
                      type="number"
                      min="3"
                      max="26"
                      value={seatManagerForm.seatsPerRow}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-maxSeats"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Max / Booking
                    </label>
                    <input
                      id="layout-maxSeats"
                      name="maxSeatsPerBooking"
                      type="number"
                      min="1"
                      max="20"
                      value={seatManagerForm.maxSeatsPerBooking}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-holdMinutes"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Hold (mins)
                    </label>
                    <input
                      id="layout-holdMinutes"
                      name="holdDurationMinutes"
                      type="number"
                      min="1"
                      max="30"
                      value={seatManagerForm.holdDurationMinutes}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="layout-left"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Left Section Seats
                    </label>
                    <input
                      id="layout-left"
                      name="left"
                      type="number"
                      min="0"
                      value={seatManagerForm.left}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-middle"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Middle Section Seats
                    </label>
                    <input
                      id="layout-middle"
                      name="middle"
                      type="number"
                      min="1"
                      value={seatManagerForm.middle}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="layout-right"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Right Section Seats
                    </label>
                    <input
                      id="layout-right"
                      name="right"
                      type="number"
                      min="0"
                      value={seatManagerForm.right}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label
                      htmlFor="price-front"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Front Price (₹)
                    </label>
                    <input
                      id="price-front"
                      name="front"
                      type="number"
                      min="0"
                      value={seatManagerForm.front}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="price-middle"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Middle Price (₹)
                    </label>
                    <input
                      id="price-middle"
                      name="middlePrice"
                      type="number"
                      min="0"
                      value={seatManagerForm.middlePrice}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="price-back"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Back Price (₹)
                    </label>
                    <input
                      id="price-back"
                      name="back"
                      type="number"
                      min="0"
                      value={seatManagerForm.back}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="price-corner"
                      className="block text-xs font-semibold uppercase text-slate-600"
                    >
                      Corner Price (₹)
                    </label>
                    <input
                      id="price-corner"
                      name="corner"
                      type="number"
                      min="0"
                      value={seatManagerForm.corner}
                      onChange={handleSeatManagerChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={seatManagerSaving}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    Save Layout &amp; Pricing
                  </button>
                  <button
                    type="button"
                    disabled={seatManagerSaving}
                    onClick={handleUpdatePricesOnly}
                    className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                  >
                    Update Future Prices Only
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </section>
  );
}
