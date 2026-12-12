import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import AdminControlCenterLayout from '../components/admin/AdminControlCenterLayout.jsx';
import AdminAnalyticsPanel from '../components/admin/AdminAnalyticsPanel.jsx';
import AdminSeatManagementPanel from '../components/admin/AdminSeatManagementPanel.jsx';
import AdminBookingManagementPanel from '../components/admin/AdminBookingManagementPanel.jsx';
import AdminUserManagementPanel from '../components/admin/AdminUserManagementPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  addSeatsToEvent,
  blockAdminSeat,
  createEvent,
  deleteEvent,
  fetchAdminAnalytics,
  fetchAdminBookings,
  fetchAdminDashboard,
  fetchAdminSeats,
  fetchAdminSettings,
  fetchAdminUser,
  fetchAdminUsers,
  unblockAdminSeat,
  updateAdminEventStatus,
  updateAdminSettings,
  updateAdminUserStatus,
  updateEvent,
  uploadAdminEventPoster,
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
  status: 'published',
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const { user, logout, updateUserProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const [stats, setStats] = useState({
    totalEvents: 0,
    upcomingEvents: 0,
    totalBookings: 0,
    confirmedBookings: 0,
    cancelledBookings: 0,
    totalTicketsSold: 0,
    availableTickets: 0,
  });
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);

  const [analytics, setAnalytics] = useState(null);
  const [seatData, setSeatData] = useState(null);
  const [adminBookingsData, setAdminBookingsData] = useState(null);
  const [adminUsersData, setAdminUsersData] = useState(null);
  const [selectedAdminUser, setSelectedAdminUser] = useState(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState(false);

  const [searchFilter, setSearchFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [tabLoading, setTabLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [posterFile, setPosterFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [seatInputs, setSeatInputs] = useState({});
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [busyEventId, setBusyEventId] = useState(null);

  const [settingsForm, setSettingsForm] = useState({
    maxTicketsPerBooking: 10,
    seatHoldDurationMinutes: 5,
    defaultEventVisibility: 'published',
    allowNewRegistrations: true,
    adminName: user?.name || '',
    adminEmail: user?.email || '',
    currentPassword: '',
    newPassword: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const loadDashboard = useCallback(async (search = '', category = '') => {
    setLoading(true);
    setError('');
    try {
      const dashData = await fetchAdminDashboard({ search, category });
      if (dashData.stats) setStats(dashData.stats);
      setEvents(dashData.events || []);
      setBookings(dashData.bookings || []);
      setCategoryBreakdown(dashData.categoryBreakdown || []);
      setRecentActivity(dashData.recentActivity || []);
      const analyticsData = await fetchAdminAnalytics().catch((err) => {
        setError(
          `Dashboard loaded, but analytics could not be retrieved: ${err.message || 'Please try again.'}`
        );
        return null;
      });
      if (analyticsData) setAnalytics(analyticsData);
    } catch (err) {
      setError(err.message || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAnalytics = useCallback(async (filters = {}) => {
    setTabLoading(true);
    setError('');
    try {
      setAnalytics(await fetchAdminAnalytics(filters));
    } catch (err) {
      setError(err.message || 'Unable to load platform analytics.');
    } finally {
      setTabLoading(false);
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

  const loadUserManagement = useCallback(async (filters = {}) => {
    setTabLoading(true);
    setError('');
    try {
      const data = await fetchAdminUsers(filters);
      setAdminUsersData(data);
    } catch (err) {
      setError(err.message || 'Unable to load user accounts.');
    } finally {
      setTabLoading(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setTabLoading(true);
    setError('');
    try {
      const data = await fetchAdminSettings();
      if (data) {
        setSettingsForm((prev) => ({
          ...prev,
          maxTicketsPerBooking: data.settings?.maxTicketsPerBooking ?? 10,
          seatHoldDurationMinutes: data.settings?.seatHoldDurationMinutes ?? 5,
          defaultEventVisibility: data.settings?.defaultEventVisibility || 'published',
          allowNewRegistrations: data.settings?.allowNewRegistrations !== false,
          adminName: data.adminProfile?.name || prev.adminName,
          adminEmail: data.adminProfile?.email || prev.adminEmail,
          currentPassword: '',
          newPassword: '',
        }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load admin settings.');
    } finally {
      setTabLoading(false);
    }
  }, []);

  const loadUserDetails = async (userId) => {
    const userSummary = adminUsersData?.users?.find(
      (adminUser) => adminUser._id === userId
    );
    setSelectedAdminUser(
      userSummary ? { user: userSummary, bookings: [] } : null
    );
    setUserDetailsLoading(true);
    setError('');
    try {
      setSelectedAdminUser(await fetchAdminUser(userId));
    } catch (err) {
      setSelectedAdminUser(null);
      setError(err.message || 'Unable to load user profile.');
    } finally {
      setUserDetailsLoading(false);
    }
  };

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setError('');
    setSuccess('');
    if (tab === 'seats') {
      loadSeatManagement();
    } else if (tab === 'bookings') {
      loadBookingManagement();
    } else if (tab === 'users') {
      loadUserManagement();
    } else if (tab === 'analytics') {
      loadAnalytics();
    } else if (tab === 'settings') {
      loadSettings();
    }
  };

  const handleSettingsChange = (e) => {
    const { name, type, value, checked } = e.target;
    setSettingsForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (settingsForm.newPassword && !settingsForm.currentPassword) {
      setError('Current password is required to set a new password.');
      return;
    }

    const payload = {
      maxTicketsPerBooking: Number(settingsForm.maxTicketsPerBooking),
      seatHoldDurationMinutes: Number(settingsForm.seatHoldDurationMinutes),
      defaultEventVisibility: settingsForm.defaultEventVisibility,
      allowNewRegistrations: Boolean(settingsForm.allowNewRegistrations),
      adminName: settingsForm.adminName.trim(),
      adminEmail: settingsForm.adminEmail.trim(),
    };
    if (settingsForm.newPassword) {
      payload.currentPassword = settingsForm.currentPassword;
      payload.newPassword = settingsForm.newPassword;
    }

    setSavingSettings(true);
    try {
      const result = await updateAdminSettings(payload);
      if (result?.adminProfile) {
        updateUserProfile?.(result.adminProfile);
      }
      setSettingsForm((prev) => ({
        ...prev,
        maxTicketsPerBooking: result?.settings?.maxTicketsPerBooking ?? prev.maxTicketsPerBooking,
        seatHoldDurationMinutes: result?.settings?.seatHoldDurationMinutes ?? prev.seatHoldDurationMinutes,
        defaultEventVisibility: result?.settings?.defaultEventVisibility || prev.defaultEventVisibility,
        allowNewRegistrations: result?.settings?.allowNewRegistrations ?? prev.allowNewRegistrations,
        adminName: result?.adminProfile?.name || prev.adminName,
        adminEmail: result?.adminProfile?.email || prev.adminEmail,
        currentPassword: '',
        newPassword: '',
      }));
      setSuccess('Admin settings updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update admin settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUserStatusUpdate = async (userId, isActive) => {
    setError('');
    setSuccess('');
    try {
      const result = await updateAdminUserStatus(userId, isActive);
      setSuccess(
        `${result.user.name} ${isActive ? 'activated' : 'deactivated'} successfully.`
      );
      await loadUserManagement();
      if (selectedAdminUser?.user?._id === userId) {
        await loadUserDetails(userId);
      }
    } catch (err) {
      setError(err.message || 'Unable to update account status.');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setPosterFile(null);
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
      status: event.status || 'published',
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
      status: form.status,
    };

    setSubmitting(true);
    try {
      let savedEvent;
      if (editingId) {
        savedEvent = await updateEvent(editingId, payload);
      } else {
        savedEvent = await createEvent(payload);
      }

      if (posterFile) {
        try {
          await uploadAdminEventPoster(savedEvent._id, posterFile);
        } catch (uploadError) {
          setEditingId(savedEvent._id);
          setError(
            `Event saved, but its poster upload failed: ${uploadError.message || 'Please try again.'}`
          );
          await loadDashboard(searchFilter, categoryFilter);
          return;
        }
      }

      setSuccess(`Event ${savedEvent.eventCode} ${editingId ? 'updated' : 'created'}.`);
      resetForm();
      await loadDashboard(searchFilter, categoryFilter);
    } catch (err) {
      setError(err.message || 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePosterSelection = (event) => {
    const file = event.target.files?.[0] || null;
    setError('');
    if (
      file &&
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ) {
      setPosterFile(null);
      setError('Poster must be a PNG, JPEG, or WebP image.');
      return;
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setPosterFile(null);
      setError('Poster image must be 5 MB or smaller.');
      return;
    }
    setPosterFile(file);
  };

  const handleToggleEventStatus = async (event) => {
    const nextStatus = event.status === 'draft' ? 'published' : 'draft';
    setError('');
    setSuccess('');
    setBusyEventId(event._id);
    try {
      await updateAdminEventStatus(event._id, nextStatus);
      setSuccess(
        `${event.eventCode} ${nextStatus === 'published' ? 'published' : 'unpublished'}.`
      );
      await loadDashboard(searchFilter, categoryFilter);
    } catch (err) {
      setError(err.message || 'Unable to update event visibility.');
    } finally {
      setBusyEventId(null);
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
    <AdminControlCenterLayout
      activeSection={activeTab}
      onNavigate={handleTabSwitch}
      user={user}
      notificationCount={recentActivity.length}
      onLogout={handleLogout}
    >
      <section className="admin-workspace">

      <ErrorMessage message={error} />

      {success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {success}
        </div>
      )}

      {activeTab === 'overview' && (
      <div className="admin-stat-grid">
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
          <p className="mt-1 text-xs text-slate-500">Confirmed ticket quantity</p>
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
      )}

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
        <AdminAnalyticsPanel
          analytics={analytics}
          loading={tabLoading}
          onFilter={loadAnalytics}
        />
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
        </>
      )}

      {activeTab === 'events' && (
        <>
          <form
            onSubmit={handleFormSubmit}
            className="admin-panel rounded-2xl p-6 shadow-xs"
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
                  htmlFor="admin-event-status"
                  className="block text-sm font-medium text-slate-700"
                >
                  Publishing status
                </label>
                <select
                  id="admin-event-status"
                  name="status"
                  value={form.status}
                  onChange={handleFormChange}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft (hidden from customers)</option>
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
                  placeholder="Paste an approved poster URL or local image path"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-poster-upload"
                  className="block text-sm font-medium text-slate-700"
                >
                  Upload poster (PNG, JPEG, WebP; max 5 MB)
                </label>
                <input
                  key={posterFile ? posterFile.name : 'empty-poster'}
                  id="admin-poster-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePosterSelection}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-semibold"
                />
                {posterFile && (
                  <p className="mt-1 text-xs text-slate-500">
                    Selected: {posterFile.name}
                  </p>
                )}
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

          <div className="admin-panel rounded-2xl p-6 shadow-xs">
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
                      <th className="py-3 pr-4">Visibility</th>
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
                        <td className="py-3 pr-4">
                          <span className="admin-role-badge">
                            {ev.status || 'published'}
                          </span>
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
                                disabled={busyEventId === ev._id}
                                onClick={() => handleToggleEventStatus(ev)}
                                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                              >
                                {ev.status === 'draft' ? 'Publish' : 'Unpublish'}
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
        </>
      )}

      {activeTab === 'overview' && (
        <>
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
      {activeTab === 'users' && (
        <AdminUserManagementPanel
          userData={adminUsersData}
          selectedUserData={selectedAdminUser}
          loading={tabLoading}
          detailsLoading={userDetailsLoading}
          currentUserId={user?.id || user?._id}
          onFilter={loadUserManagement}
          onSelectUser={loadUserDetails}
          onCloseUser={() => setSelectedAdminUser(null)}
          onUpdateStatus={handleUserStatusUpdate}
        />
      )}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <section className="admin-panel admin-settings">
            <div className="admin-panel__heading">
              <div>
                <p className="admin-eyebrow">Admin controls</p>
                <h2>Platform &amp; account settings</h2>
              </div>
              <span className="admin-helper-text">Saved to MongoDB</span>
            </div>

            <form onSubmit={handleSettingsSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="setting-max-tickets"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Max tickets per booking
                  </label>
                  <input
                    id="setting-max-tickets"
                    name="maxTicketsPerBooking"
                    type="number"
                    min="1"
                    max="20"
                    required
                    value={settingsForm.maxTicketsPerBooking}
                    onChange={handleSettingsChange}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-hold-duration"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Seat hold duration (minutes)
                  </label>
                  <input
                    id="setting-hold-duration"
                    name="seatHoldDurationMinutes"
                    type="number"
                    min="1"
                    max="30"
                    required
                    value={settingsForm.seatHoldDurationMinutes}
                    onChange={handleSettingsChange}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="setting-default-visibility"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Default event visibility
                  </label>
                  <select
                    id="setting-default-visibility"
                    name="defaultEventVisibility"
                    value={settingsForm.defaultEventVisibility}
                    onChange={handleSettingsChange}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="published">Published (publicly listed)</option>
                    <option value="draft">Draft (admin preview only)</option>
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                    <input
                      type="checkbox"
                      name="allowNewRegistrations"
                      checked={Boolean(settingsForm.allowNewRegistrations)}
                      onChange={handleSettingsChange}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>Allow new customer registrations</span>
                  </label>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <h3 className="text-sm font-bold text-slate-900">
                  Administrator account
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="setting-admin-name"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Admin display name
                    </label>
                    <input
                      id="setting-admin-name"
                      name="adminName"
                      type="text"
                      required
                      value={settingsForm.adminName}
                      onChange={handleSettingsChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-admin-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Admin email address
                    </label>
                    <input
                      id="setting-admin-email"
                      name="adminEmail"
                      type="email"
                      required
                      value={settingsForm.adminEmail}
                      onChange={handleSettingsChange}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-current-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current password (to change password)
                    </label>
                    <input
                      id="setting-current-password"
                      name="currentPassword"
                      type="password"
                      value={settingsForm.currentPassword}
                      onChange={handleSettingsChange}
                      placeholder="Leave blank to keep existing"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-new-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      New password
                    </label>
                    <input
                      id="setting-new-password"
                      name="newPassword"
                      type="password"
                      minLength={8}
                      value={settingsForm.newPassword}
                      onChange={handleSettingsChange}
                      placeholder="Minimum 8 characters"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="admin-button admin-button--primary"
                >
                  {savingSettings ? 'Saving settings...' : 'Save Settings'}
                </button>
              </div>
            </form>
          </section>

          <section className="admin-panel admin-settings">
            <div className="admin-panel__heading">
              <div>
                <p className="admin-eyebrow">System configuration</p>
                <h2>Workspace policies</h2>
              </div>
              <span className="admin-helper-text">Read-only reference</span>
            </div>
            <div className="admin-settings-grid">
              <article>
                <span>Event visibility</span>
                <strong>Published and draft</strong>
                <p>
                  Only published events appear in customer listings and booking
                  flows. Drafts remain available to administrators.
                </p>
              </article>
              <article>
                <span>Poster uploads</span>
                <strong>PNG, JPEG, or WebP · 5 MB max</strong>
                <p>
                  Files are stored in the backend upload directory configured by
                  <code> UPLOAD_DIR</code>.
                </p>
              </article>
              <article>
                <span>Account access</span>
                <strong>Role-based, server enforced</strong>
                <p>
                  Deactivated customer accounts cannot sign in or use protected
                  endpoints. Administrator accounts cannot be deactivated here.
                </p>
              </article>
              <article>
                <span>Booking and payment</span>
                <strong>Ticket reservations only</strong>
                <p>
                  Inventory and booking totals are managed by the backend. No
                  payment gateway or payment processing is enabled.
                </p>
              </article>
            </div>
          </section>
        </div>
      )}
      </section>
    </AdminControlCenterLayout>
  );
}
