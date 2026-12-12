import { useState } from 'react';

const NAV_ITEMS = [
  { key: 'overview', label: 'Platform Overview', group: 'Operations' },
  { key: 'events', label: 'Event Management', group: 'Operations' },
  { key: 'seats', label: 'Seat Management', group: 'Operations' },
  { key: 'bookings', label: 'Booking Management', group: 'Operations' },
  { key: 'users', label: 'User Management', group: 'Insights' },
  { key: 'analytics', label: 'Analytics', group: 'Insights' },
  { key: 'settings', label: 'Settings', group: 'System' },
];

const PAGE_TITLES = Object.fromEntries(
  NAV_ITEMS.map(({ key, label }) => [key, label])
);

export default function AdminControlCenterLayout({
  activeSection,
  onNavigate,
  user,
  notificationCount = 0,
  onLogout,
  children,
}) {
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const navigate = (section) => {
    onNavigate(section);
    setMobileNavOpen(false);
  };

  return (
    <div
      className={`admin-control-center ${
        !desktopSidebarOpen ? 'admin-control-center--collapsed' : ''
      }`}
    >
      {mobileNavOpen && (
        <button
          type="button"
          className="admin-sidebar-overlay"
          aria-label="Close admin navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        id="admin-sidebar"
        className={`admin-sidebar ${
          mobileNavOpen ? 'admin-sidebar--open' : ''
        }`}
      >
        <div className="admin-brand">
          <span className="admin-brand__mark">SP</span>
          <span className="admin-brand__copy">
            <strong>StagePass</strong>
            <small>ADMIN CONTROL CENTER</small>
          </span>
        </div>

        <nav className="admin-sidebar__nav" aria-label="Admin control center">
          {['Operations', 'Insights', 'System'].map((group) => (
            <div className="admin-sidebar__group" key={group}>
              <p>{group}</p>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-current={activeSection === item.key ? 'page' : undefined}
                  className={`admin-sidebar__link ${
                    activeSection === item.key ? 'is-active' : ''
                  }`}
                  onClick={() => navigate(item.key)}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar__footer">
          <div className="admin-session-mark" aria-hidden="true">
            <span />
          </div>
          <div>
            <strong>Secure admin session</strong>
            <span>Role-based access enabled</span>
          </div>
          <button type="button" onClick={onLogout} aria-label="Log out">
            Logout
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-desktop-toggle"
            aria-controls="admin-sidebar"
            aria-expanded={desktopSidebarOpen}
            aria-label={
              desktopSidebarOpen ? 'Close admin sidebar' : 'Open admin sidebar'
            }
            onClick={() => setDesktopSidebarOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              {desktopSidebarOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 19l-7-7 7-7"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>

          <button
            type="button"
            className="admin-menu-toggle"
            aria-controls="admin-sidebar"
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              {mobileNavOpen ? (
                <path
                  strokeLinecap="round"
                  d="M6 6l12 12M18 6L6 18"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
            <span className="sr-only">
              {mobileNavOpen ? 'Close admin menu' : 'Open admin menu'}
            </span>
          </button>

          <div className="admin-topbar__title">
            <p>StagePass Admin / {PAGE_TITLES[activeSection]}</p>
            <h1>{PAGE_TITLES[activeSection]}</h1>
          </div>

          <div className="admin-topbar__actions">
            <button
              type="button"
              className="admin-notification-button"
              aria-label={`Recent activity${notificationCount ? `, ${notificationCount} records` : ''}`}
              onClick={() => navigate('overview')}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M18 8a6 6 0 00-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4"
                />
              </svg>
              {notificationCount > 0 && (
                <span aria-hidden="true">{Math.min(notificationCount, 9)}</span>
              )}
            </button>

            <div className="admin-profile">
              <button
                type="button"
                className="admin-profile__trigger"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((open) => !open)}
              >
                <span className="admin-profile__avatar" aria-hidden="true">
                  {(user?.name || 'A')
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="admin-profile__identity">
                  <strong>{user?.name || 'Administrator'}</strong>
                  <small>Platform administrator</small>
                </span>
                <span aria-hidden="true">⌄</span>
              </button>
              {profileMenuOpen && (
                <div className="admin-profile__menu">
                  <span>{user?.email || 'Admin account'}</span>
                  <button type="button" onClick={onLogout}>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
