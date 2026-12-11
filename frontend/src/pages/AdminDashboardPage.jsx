import { useCallback, useEffect, useState } from 'react';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import AdminAnalyticsPanel from '../components/admin/AdminAnalyticsPanel.jsx';
import AdminSeatManagementPanel from '../components/admin/AdminSeatManagementPanel.jsx';
import AdminBookingManagementPanel from '../components/admin/AdminBookingManagementPanel.jsx';
import {
  addSeatsToEvent,
  blockAdminSeat,
  createEvent,
  deleteEvent,
  fetchAdminAnalytics,
  fetchAdminBookings,
  fetchAdminDashboard,
  fetchAdminSeats,
  unblockAdminSeat,
  updateEvent,
  updateShowtimeLayout,
  updateShowtimePricing,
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
  theatreLocation: '',
  language: '',
  genre: '',
  category: 'movie',
  startsAt: '',
  durationMinutes: '',
  ticketPrice: '150',
  availableSeats: '80',
  imageUrl: '',
};

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');

  const [stats, setStats] = useState({
    totalEvents: 0,
    upcomingEvents: 0,
    totalBookings: 0,
    confirmedBookings: 0,
    cancelledBookings: 0,
    totalTicketsSold: 0,
    availableTickets: 0,
    totalRevenue: 0,
  });
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);

  const [analytics, setAnalytics] = useState(null);
  const [seatData, setSeatData] = useState(null);
  const [adminBookingsData, setAdminBookingsData] = useState(null);

  const [searchFilter, setSearchFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [seatInputs, setSeatInputs] = useState({});
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [busyEventId, setBusyEventId] = useState(null);

  const loadDashboard = useCallback(async (search = '', category = '') => {
    setLoading(true);
    setError('');
    try {
      const [dashData, analyticsData] = await Promise.all([
        fetchAdminDashboard({ search, category }),
        fetchAdminAnalytics().catch(() => null),
      ]);
      if (dashData.stats) setStats(dashData.stats);
      setEvents(dashData.events || []);
      setBookings(dashData.bookings || []);
      setCategoryBreakdown(dashData.categoryBreakdown || []);
      setRecentActivity(dashData.recentActivity || []);
      if (analyticsData) setAnalytics(analyticsData);
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard('', '');
  }, [loadDashboard]);

  const loadSeatManagement = useCallback(async (params = {}) => {
    setTabLoading(true);
    setError('');
    try {
      const data = await fetchAdminSeats(params);
      setSeatData(data);
    } catch (err) {
      setError(err.message || 'Unable to load theatre seat management.');
    } finally {
      setTabLoading(false);
    }
  }, []);

  const loadBookingManagement = useCallback(async (filters = {}) => {
    setTabLoading(true);
    setError('');
    try {
      const data = await fetchAdminBookings(filters);
      setAdminBookingsData(data);
    } catch (err) {
      setError(err.message || 'Unable to load booking management.');
    } finally {
      setTabLoading(false);
    }
  }, []);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setError('');
    setSuccess('');
    if (tab === 'seats') {
      loadSeatManagement();
    } else if (tab === 'bookings') {
      loadBookingManagement();
    } else if (tab === 'analytics') {
      loadDashboard(searchFilter, categoryFilter);
    }
  };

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
      theatreLocation: event.theatreLocation || '',
      language: event.language || '',
      genre: event.genre || '',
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
      theatreLocation: form.theatreLocation.trim(),
      language: form.language.trim(),
      genre: form.genre.trim(),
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
        setSuccess(`Event ${updated.eventCode} updated.`);
      } else {
        const created = await createEvent(payload);
        setSuccess(`Event ${created.eventCode} created.`);
      }
      resetForm();
      await loadDashboard(searchFilter, categoryFilter);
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
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      setSuccess(`Added ${seats} seat(s) to ${updated.eventCode}.`);
      await loadDashboard(searchFilter, categoryFilter);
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
      setPendingDeleteId(null);
      setSuccess('Event deleted successfully.');
      await loadDashboard(searchFilter, categoryFilter);
    } catch (err) {
      setError(err.message || 'Unable to delete event.');
      setPendingDeleteId(null);
    } finally {
      setBusyEventId(null);
    }
  };

  const handleToggleBlockSeat = async (seat) => {
    setError('');
    setSuccess('');
    try {
      if (seat.status === 'blocked') {
        await unblockAdminSeat(seat._id);
        setSuccess(`Seat ${seat.seatNumber} unblocked.`);
      } else {
        await blockAdminSeat(seat._id);
        setSuccess(`Seat ${seat.seatNumber} blocked.`);
      }
      await loadSeatManagement({
        showtimeId: seatData?.selectedShowtime?._id || '',
      });
    } catch (err) {
      setError(err.message || 'Unable to update seat status.');
    }
  };

  const handleSaveLayout = async (showtimeId, config) => {
    setError('');
    setSuccess('');
    try {
      await updateShowtimeLayout(showtimeId, config);
      setSuccess('Theatre seat layout and pricing updated.');
      await loadSeatManagement({ showtimeId });
    } catch (err) {
      setError(err.message || 'Failed to update seat layout.');
    }
  };

  const handleSavePricing = async (showtimeId, categoryPrices) => {
    setError('');
    setSuccess('');
    try {
      await updateShowtimePricing(showtimeId, categoryPrices);
      setSuccess(
        'Updated future category prices without changing confirmed booking snapshots.'
      );
      await loadSeatManagement({ showtimeId });
    } catch (err) {
      setError(err.message || 'Failed to update category prices.');
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadDashboard(searchFilter, categoryFilter);
  };

  const confirmedPct =
    stats.totalBookings > 0
      ? Math.round((stats.confirmedBookings / stats.totalBookings) * 100)
      : 0;

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor real-time ticket inventory, theatre seating, customer
            bookings, and analytics.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Admin dashboard sections"
          className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
        >
          {[
            { key: 'overview', label: 'Overview & Events' },
            { key: 'seats', label: 'Seat Management' },
            { key: 'bookings', label: 'Booking Management' },
            { key: 'analytics', label: 'Analytics & Charts' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabSwitch(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                activeTab === tab.key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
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

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Total Events
          </p>
          <p
            data-testid="stat-total-events"
            className="mt-1 text-2xl font-bold text-slate-900"
          >
            {stats.totalEvents}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span data-testid="stat-upcoming-events">{stats.upcomingEvents}</span>{' '}
            upcoming
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Total Bookings
          </p>
          <p
            data-testid="stat-total-bookings"
            className="mt-1 text-2xl font-bold text-slate-900"
          >
            {stats.totalBookings}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            <span
              className="font-medium text-emerald-700"
              data-testid="stat-confirmed-bookings"
            >
              {stats.confirmedBookings}
            </span>{' '}
            confirmed ·{' '}
            <span
              className="font-medium text-rose-600"
              data-testid="stat-cancelled-bookings"
            >
              {stats.cancelledBookings}
            </span>{' '}
            cancelled
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Total Tickets Sold
          </p>
          <p
            data-testid="stat-tickets-sold"
            className="mt-1 text-2xl font-bold text-indigo-700"
          >
            {stats.totalTicketsSold}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Revenue:{' '}
            <span data-testid="stat-total-revenue" className="font-semibold">
              {formatCurrency(stats.totalRevenue)}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase text-slate-500">
            Available Tickets
          </p>
          <p
            data-testid="stat-available-tickets"
            className="mt-1 text-2xl font-bold text-emerald-700"
          >
            {stats.availableTickets}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across upcoming events</p>
        </div>
      </div>

      {activeTab === 'seats' && (
        <AdminSeatManagementPanel
          seatData={seatData}
          loading={tabLoading}
          onSelectFilter={loadSeatManagement}
          onToggleBlockSeat={handleToggleBlockSeat}
          onSaveLayout={handleSaveLayout}
          onSavePricing={handleSavePricing}
        />
      )}

      {activeTab === 'bookings' && (
        <AdminBookingManagementPanel
          bookingData={adminBookingsData}
          events={events}
          loading={tabLoading}
          onFilter={loadBookingManagement}
        />
      )}

      {activeTab === 'analytics' && (
        <AdminAnalyticsPanel analytics={analytics} />
      )}

      {activeTab === 'overview' && (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
                Booking Conversion &amp; Status Breakdown
              </h2>
              <div className="mt-4 space-y-3">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>Confirmed ({confirmedPct}%)</span>
                  <span>Cancelled ({100 - confirmedPct}%)</span>
                </div>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    style={{ width: `${confirmedPct}%` }}
                    className="bg-emerald-500 transition-all"
                  />
                  <div
                    style={{
                      width: `${stats.totalBookings > 0 ? 100 - confirmedPct : 0}%`,
                    }}
                    className="bg-rose-400 transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
                Inventory by Category
              </h2>
              {categoryBreakdown.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">No events yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {categoryBreakdown.map((item) => {
                    const maxSeats = Math.max(
                      1,
                      ...categoryBreakdown.map((c) => c.availableSeats)
                    );
                    const pct = Math.round(
                      (item.availableSeats / maxSeats) * 100
                    );
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium capitalize text-slate-700">
                            {item.category} ({item.events})
                          </span>
                          <span className="text-slate-500">
                            {item.availableSeats} seats
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{ width: `${pct}%` }}
                            className="h-full rounded-full bg-indigo-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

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
                  htmlFor="admin-location"
                  className="block text-sm font-medium text-slate-700"
                >
                  Location (optional)
                </label>
                <input
                  id="admin-location"
                  name="theatreLocation"
                  type="text"
                  value={form.theatreLocation}
                  onChange={handleFormChange}
                  placeholder="Bengaluru"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-language"
                  className="block text-sm font-medium text-slate-700"
                >
                  Language / Genre (optional)
                </label>
                <input
                  id="admin-language"
                  name="language"
                  type="text"
                  value={form.language}
                  onChange={handleFormChange}
                  placeholder="Hindi / Tamil"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
                />
              </div>

              <div>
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
                  placeholder="/posters/kalki-demo.jpg"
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
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Manage Events
              </h2>
              <form onSubmit={handleFilterSubmit} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  aria-label="Filter admin events"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search name, code, venue..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
                <select
                  aria-label="Filter admin events by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="">All categories</option>
                  <option value="movie">Movie</option>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                  <option value="other">Other</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
                >
                  Filter
                </button>
              </form>
            </div>

            {loading ? (
              <LoadingState message="Loading dashboard data..." />
            ) : events.length === 0 ? (
              <p className="text-sm text-slate-600">No matching events found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th className="py-3 pr-4">Code</th>
                      <th className="py-3 pr-4">Event</th>
                      <th className="py-3 pr-4">Starts At</th>
                      <th className="py-3 pr-4">Price</th>
                      <th className="py-3 pr-4">Available / Total</th>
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
                          {ev.availableSeats} / {ev.totalSeats ?? ev.availableSeats}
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
                            <div className="inline-flex items-center gap-2">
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

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
              <h2 className="mb-4 text-lg font-semibold text-slate-900">
                Recent Bookings
              </h2>
              {bookings.length === 0 ? (
                <p className="text-sm text-slate-600">No bookings recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                        <th className="py-2.5 pr-3">Customer</th>
                        <th className="py-2.5 pr-3">Event</th>
                        <th className="py-2.5 pr-3">Qty</th>
                        <th className="py-2.5 pr-3">Total</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5">Booked At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bookings.map((b) => (
                        <tr key={b._id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-slate-900">
                              {b.user?.name || 'Customer'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {b.user?.email || '—'}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-slate-900">
                              {b.event?.name || b.eventSnapshot?.name || 'Event'}
                            </p>
                            <p className="font-mono text-xs text-slate-500">
                              {b.event?.eventCode || b.eventSnapshot?.eventCode || ''}
                            </p>
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            {b.tickets}
                          </td>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            {formatCurrency(b.totalPrice)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${
                                b.status === 'confirmed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td className="py-2.5 text-xs text-slate-600">
                            {formatDateTime(b.bookedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="mb-4 text-lg font-semibold text-slate-900">
                Recent Activity
              </h2>
              {recentActivity.length === 0 ? (
                <p className="text-sm text-slate-600">No recent activity.</p>
              ) : (
                <ul className="space-y-3 text-sm">
                  {recentActivity.map((act) => (
                    <li
                      key={act.id}
                      className="rounded-lg border border-slate-100 bg-slate-50 p-3"
                    >
                      <p className="font-medium text-slate-800">{act.message}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(act.timestamp)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
