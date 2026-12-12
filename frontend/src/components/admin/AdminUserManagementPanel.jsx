import { useState } from 'react';
import LoadingState from '../LoadingState.jsx';
import { formatDateTime } from '../../utils/formatters.js';

const EMPTY_FILTERS = { search: '', status: 'all', role: 'all', page: 1 };

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
        active
          ? 'bg-emerald-50 text-emerald-800'
          : 'bg-rose-50 text-rose-800'
      }`}
    >
      {active ? 'Active' : 'Deactivated'}
    </span>
  );
}

export default function AdminUserManagementPanel({
  userData,
  selectedUserData,
  loading,
  detailsLoading,
  currentUserId,
  onFilter,
  onSelectUser,
  onCloseUser,
  onUpdateStatus,
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const users = userData?.users || [];
  const stats = userData?.stats || { total: 0, active: 0, inactive: 0 };
  const pagination = userData?.pagination;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFilters((previous) => ({ ...previous, [name]: value, page: 1 }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onFilter(filters);
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    onFilter(EMPTY_FILTERS);
  };

  const handleConfirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    await onUpdateStatus(
      pendingStatusChange.user._id,
      pendingStatusChange.isActive
    );
    setPendingStatusChange(null);
  };

  const changePage = (page) => {
    const nextFilters = { ...filters, page };
    setFilters(nextFilters);
    onFilter(nextFilters);
  };

  return (
    <section className="admin-workspace" aria-labelledby="admin-users-title">
      <div className="admin-workspace__heading">
        <div>
          <p className="admin-eyebrow">People &amp; accounts</p>
          <h2 id="admin-users-title">User Management</h2>
          <p>Review customer accounts and their booking activity.</p>
        </div>
      </div>

      {(() => {
  const toneStyles = {
    navy: 'text-indigo-900',
    green: 'text-emerald-600',
    coral: 'text-rose-600',
  };

  const metrics = [
    { label: 'Registered users', value: stats.total, tone: 'navy' },
    { label: 'Active accounts', value: stats.active, tone: 'green' },
    { label: 'Deactivated accounts', value: stats.inactive, tone: 'coral' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {metrics.map((metric) => (
        <article
          key={metric.label}
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {metric.label}
          </p>
          <strong
            className={`mt-2 text-3xl font-bold tracking-tight ${
              toneStyles[metric.tone] || 'text-slate-900'
            }`}
          >
            {metric.value}
          </strong>
        </article>
      ))}
    </div>
  );
})()}


      <form
  className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4 lg:items-end"
  onSubmit={handleSubmit}
>
  <label className="flex flex-col gap-1.5">
    <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
      Search users
    </span>
    <input
      name="search"
      value={filters.search}
      onChange={handleChange}
      placeholder="Name or email"
      aria-label="Search users by name or email"
      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    />
  </label>

  <label className="flex flex-col gap-1.5">
    <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
      Account status
    </span>
    <select
      name="status"
      value={filters.status}
      onChange={handleChange}
      aria-label="Filter users by account status"
      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    >
      <option value="all">All accounts</option>
      <option value="active">Active</option>
      <option value="inactive">Deactivated</option>
    </select>
  </label>

  <label className="flex flex-col gap-1.5">
    <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
      Role
    </span>
    <select
      name="role"
      value={filters.role}
      onChange={handleChange}
      aria-label="Filter users by role"
      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    >
      <option value="all">All roles</option>
      <option value="user">Customer</option>
      <option value="admin">Administrator</option>
    </select>
  </label>

  <div className="flex items-center gap-2.5 pt-2 sm:pt-0">
    <button
      type="submit"
      className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 cursor-pointer"
    >
      Apply filters
    </button>
    <button
      type="button"
      onClick={handleReset}
      className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-red-500 px-4 text-sm font-medium text-white transition hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 cursor-pointer"
    >
      Reset
    </button>
  </div>
</form>

      <div className="admin-panel">
        <div className="admin-panel__heading">
          <div>
            <h3>Registered accounts</h3>
            <p>{pagination?.total ?? users.length} matching users</p>
          </div>
        </div>

        {loading && !userData ? (
          <LoadingState message="Loading user accounts..." />
        ) : users.length === 0 ? (
          <div className="admin-empty-state">
            <strong>No users found</strong>
            <p>Try changing the search or account filters.</p>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Bookings</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const protectedAccount =
                    user.role === 'admin' || user._id === currentUserId;
                  return (
                    <tr key={user._id}>
                      <td>
                        <strong>{user.name}</strong>
                        <span className="admin-table__secondary">
                          {user.email}
                        </span>
                      </td>
                      <td>
                        <span className="admin-role-badge">
                          {user.role === 'admin' ? 'Administrator' : 'Customer'}
                        </span>
                      </td>
                      <td>
                        <StatusBadge active={user.isActive} />
                      </td>
                      <td>
                        <strong>{user.bookingCount}</strong>
                        <span className="admin-table__secondary">
                          {user.tickets} confirmed tickets
                        </span>
                      </td>
                      <td>{formatDateTime(user.createdAt)}</td>
                      <td>
                        <div className="admin-table__actions">
                          <button
                            type="button"
                            className="admin-button admin-button--small admin-button--secondary"
                            onClick={() => onSelectUser(user._id)}
                          >
                            View profile
                          </button>
                          <button
                            type="button"
                            className={`admin-button admin-button--small ${
                              user.isActive
                                ? 'admin-button--danger'
                                : 'admin-button--primary'
                            }`}
                            disabled={protectedAccount}
                            title={
                              protectedAccount
                                ? 'Administrator accounts and your own account are protected'
                                : undefined
                            }
                            onClick={() =>
                              setPendingStatusChange({
                                user,
                                isActive: !user.isActive,
                              })
                            }
                          >
                            {user.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="admin-pagination">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div>
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={pagination.page <= 1}
                onClick={() => changePage(pagination.page - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => changePage(pagination.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedUserData && (
        <div className="admin-panel" aria-live="polite">
          <div className="admin-panel__heading">
            <div>
              <p className="admin-eyebrow">Account profile</p>
              <h3>{selectedUserData.user.name}</h3>
            </div>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={onCloseUser}
            >
              Close profile
            </button>
          </div>
          {detailsLoading ? (
            <LoadingState message="Loading user profile..." />
          ) : (
            <>
              <dl className="admin-profile-grid">
                <div>
                  <dt>Email</dt>
                  <dd>{selectedUserData.user.email}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{selectedUserData.user.role}</dd>
                </div>
                <div>
                  <dt>Account status</dt>
                  <dd>
                    <StatusBadge active={selectedUserData.user.isActive} />
                  </dd>
                </div>
                <div>
                  <dt>Joined</dt>
                  <dd>{formatDateTime(selectedUserData.user.createdAt)}</dd>
                </div>
              </dl>

              <div className="admin-panel__subheading">
                <h4>Booking history</h4>
                <span>{selectedUserData.bookings.length} records</span>
              </div>
              {selectedUserData.bookings.length === 0 ? (
                <div className="admin-empty-state">
                  <p>No booking history for this account.</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Showtime</th>
                        <th>Seats</th>
                        <th>Tickets</th>
                        <th>Status</th>
                        <th>Booked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedUserData.bookings.map((booking) => (
                        <tr key={booking._id}>
                          <td>
                            {booking.event?.name ||
                              booking.eventSnapshot?.name ||
                              'Event'}
                          </td>
                          <td>
                            {formatDateTime(
                              booking.showtime?.startsAt ||
                                booking.event?.startsAt ||
                                booking.eventSnapshot?.startsAt
                            )}
                          </td>
                          <td>
                            {booking.seats?.length
                              ? booking.seats.map((seat) => seat.seatNumber).join(', ')
                              : 'Quantity booking'}
                          </td>
                          <td>{booking.tickets}</td>
                          <td>
                            <span className="admin-role-badge">
                              {booking.status}
                            </span>
                          </td>
                          <td>{formatDateTime(booking.bookedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {pendingStatusChange && (
        <div className="admin-dialog-backdrop">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="admin-user-status-dialog-title"
            className="admin-dialog"
          >
            <p className="admin-eyebrow">Confirm account change</p>
            <h3 id="admin-user-status-dialog-title">
              {pendingStatusChange.isActive
                ? 'Activate this account?'
                : 'Deactivate this account?'}
            </h3>
            <p>
              {pendingStatusChange.user.name} (
              {pendingStatusChange.user.email}) will{' '}
              {pendingStatusChange.isActive ? 'be able' : 'no longer be able'}{' '}
              to sign in.
            </p>
            <div className="admin-dialog__actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() => setPendingStatusChange(null)}
              >
                Keep account
              </button>
              <button
                type="button"
                className="admin-button admin-button--primary"
                onClick={handleConfirmStatusChange}
              >
                Confirm {pendingStatusChange.isActive ? 'activation' : 'deactivation'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
