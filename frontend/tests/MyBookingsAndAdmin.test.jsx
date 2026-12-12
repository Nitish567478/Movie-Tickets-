import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import App from '../src/app/App.jsx';
import MyBookingsPage from '../src/pages/MyBookingsPage.jsx';
import AdminDashboardPage from '../src/pages/AdminDashboardPage.jsx';
import * as authApi from '../src/services/authApi.js';
import * as bookingApi from '../src/services/bookingApi.js';
import * as eventApi from '../src/services/eventApi.js';

vi.mock('../src/services/authApi.js', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

vi.mock('../src/services/bookingApi.js', () => ({
  fetchMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
  createBooking: vi.fn(),
}));

vi.mock('../src/services/eventApi.js', () => ({
  fetchUpcomingEvents: vi.fn(),
  searchEvents: vi.fn(),
  fetchEventById: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addSeatsToEvent: vi.fn(),
  fetchAdminDashboard: vi.fn(),
  fetchAdminSeats: vi.fn(),
  fetchAdminBookings: vi.fn(),
  fetchAdminUsers: vi.fn(),
  fetchAdminUser: vi.fn(),
  updateAdminEventStatus: vi.fn(),
  updateAdminUserStatus: vi.fn(),
  uploadAdminEventPoster: vi.fn(),
  fetchAdminAnalytics: vi.fn(),
  blockAdminSeat: vi.fn(),
  unblockAdminSeat: vi.fn(),
  updateShowtimeLayout: vi.fn(),
  updateShowtimePricing: vi.fn(),
  fetchAdminSettings: vi.fn(),
  updateAdminSettings: vi.fn(),
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

describe('MyBookingsPage and Admin access/dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows Cancel button only for confirmed upcoming bookings and updates after confirmation', async () => {
    const user = userEvent.setup();
    bookingApi.fetchMyBookings.mockResolvedValueOnce({
      bookings: [
        {
          _id: 'b-upcoming',
          tickets: 2,
          totalPrice: 1000,
          bookedAt: new Date().toISOString(),
          status: 'confirmed',
          event: {
            _id: 'e1',
            eventCode: 'UP-1',
            name: 'Upcoming Concert',
            venue: 'Arena',
            startsAt: futureDate,
          },
        },
        {
          _id: 'b-cancelled',
          tickets: 1,
          totalPrice: 500,
          bookedAt: new Date().toISOString(),
          status: 'cancelled',
          event: {
            _id: 'e2',
            eventCode: 'CAN-1',
            name: 'Cancelled Show',
            venue: 'Hall',
            startsAt: futureDate,
          },
        },
        {
          _id: 'b-started',
          tickets: 1,
          totalPrice: 300,
          bookedAt: pastDate,
          status: 'confirmed',
          event: {
            _id: 'e3',
            eventCode: 'PAST-1',
            name: 'Started Show',
            venue: 'Hall',
            startsAt: pastDate,
          },
        },
      ],
      pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });

    bookingApi.cancelBooking.mockResolvedValueOnce({
      booking: {
        _id: 'b-upcoming',
        tickets: 2,
        totalPrice: 1000,
        bookedAt: new Date().toISOString(),
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        event: {
          _id: 'e1',
          eventCode: 'UP-1',
          name: 'Upcoming Concert',
          venue: 'Arena',
          startsAt: futureDate,
        },
      },
      availableSeats: 22,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
    expect(screen.getByText('Started Show')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', {
      name: /cancel booking/i,
    });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    expect(
      screen.getByText(/are you sure you want to cancel/i)
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /confirm cancellation/i })
    );

    await waitFor(() => {
      expect(bookingApi.cancelBooking).toHaveBeenCalledWith('b-upcoming');
    });

    expect(
      screen.queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();
  });

  it('hides Admin Dashboard link and blocks /admin route for normal users', async () => {
    window.localStorage.setItem('stagepass_token', 'user-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'u1', name: 'Normal User', email: 'u@b.com', role: 'user' })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'u1',
      name: 'Normal User',
      email: 'u@b.com',
      role: 'user',
    });
    eventApi.fetchUpcomingEvents.mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();
    });
    expect(
      screen.queryByRole('heading', { name: /admin dashboard/i })
    ).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('hides My Bookings from navigation when logged in as admin', async () => {
    window.localStorage.setItem('stagepass_token', 'admin-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({ id: 'a1', name: 'Admin User', email: 'a@b.com', role: 'admin' })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'a1',
      name: 'Admin User',
      email: 'a@b.com',
      role: 'admin',
    });
    eventApi.fetchUpcomingEvents.mockResolvedValue({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('link', { name: /admin dashboard/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
  });

  it('uses the dedicated responsive admin shell without customer navigation', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('stagepass_token', 'admin-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({
        id: 'admin-1',
        name: 'StagePass Admin',
        email: 'admin@example.com',
        role: 'admin',
      })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'admin-1',
      name: 'StagePass Admin',
      email: 'admin@example.com',
      role: 'admin',
    });
    eventApi.fetchAdminDashboard.mockResolvedValueOnce({
      stats: {},
      events: [],
      bookings: [],
      categoryBreakdown: [],
      recentActivity: [],
    });
    eventApi.fetchAdminAnalytics.mockResolvedValueOnce({ stats: {} });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: 'Platform Overview' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Primary navigation' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /my bookings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /my bookings/i })).not.toBeInTheDocument();

    // Index numbers 01..07 should not be shown on sidebar links
    const adminNav = screen.getByRole('navigation', { name: 'Admin control center' });
    expect(within(adminNav).queryByText('01')).not.toBeInTheDocument();
    expect(within(adminNav).queryByText('07')).not.toBeInTheDocument();

    // Desktop sidebar toggle opens and closes cleanly
    const desktopToggle = screen.getByRole('button', { name: /close admin sidebar/i });
    expect(desktopToggle).toHaveAttribute('aria-expanded', 'true');
    await user.click(desktopToggle);
    const openDesktopToggle = screen.getByRole('button', { name: /open admin sidebar/i });
    expect(openDesktopToggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(openDesktopToggle);
    expect(screen.getByRole('button', { name: /close admin sidebar/i })).toHaveAttribute('aria-expanded', 'true');

    const menuButton = screen.getByRole('button', { name: 'Open admin menu' });
    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: /user management/i }));
    expect(
      screen.getByRole('heading', { name: 'User Management', level: 1 })
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /settings/i }));
    expect(
      screen.getByRole('heading', { name: 'Workspace policies' })
    ).toBeInTheDocument();
    expect(screen.getByText(/no payment gateway/i)).toBeInTheDocument();
  });

  it('loads and updates admin platform and profile settings inside the Settings tab', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem('stagepass_token', 'admin-token');
    window.localStorage.setItem(
      'stagepass_user',
      JSON.stringify({
        id: 'admin-1',
        name: 'StagePass Admin',
        email: 'admin@example.com',
        role: 'admin',
      })
    );
    authApi.fetchCurrentUser.mockResolvedValueOnce({
      id: 'admin-1',
      name: 'StagePass Admin',
      email: 'admin@example.com',
      role: 'admin',
    });
    eventApi.fetchAdminDashboard.mockResolvedValueOnce({
      stats: {},
      events: [],
      bookings: [],
      categoryBreakdown: [],
      recentActivity: [],
    });
    eventApi.fetchAdminAnalytics.mockResolvedValueOnce({ stats: {} });
    eventApi.fetchAdminSettings.mockResolvedValueOnce({
      settings: {
        maxTicketsPerBooking: 10,
        seatHoldDurationMinutes: 5,
        defaultEventVisibility: 'published',
        allowNewRegistrations: true,
      },
      adminProfile: {
        id: 'admin-1',
        name: 'StagePass Admin',
        email: 'admin@example.com',
        role: 'admin',
      },
    });
    eventApi.updateAdminSettings.mockResolvedValueOnce({
      settings: {
        maxTicketsPerBooking: 6,
        seatHoldDurationMinutes: 8,
        defaultEventVisibility: 'draft',
        allowNewRegistrations: false,
      },
      adminProfile: {
        id: 'admin-1',
        name: 'Platform Director',
        email: 'admin@example.com',
        role: 'admin',
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', { name: 'Platform Overview' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /settings/i }));
    const maxTicketsInput = await screen.findByLabelText(/max tickets per booking/i);
    expect(maxTicketsInput).toHaveValue(10);

    await user.clear(maxTicketsInput);
    await user.type(maxTicketsInput, '6');
    const adminNameInput = screen.getByLabelText(/admin display name/i);
    await user.clear(adminNameInput);
    await user.type(adminNameInput, 'Platform Director');
    await user.click(screen.getByRole('button', { name: /save settings/i }));

    await waitFor(() => {
      expect(eventApi.updateAdminSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          maxTicketsPerBooking: 6,
          adminName: 'Platform Director',
        })
      );
    });
    expect(await screen.findByText(/settings updated/i)).toBeInTheDocument();
  });

  it('renders real dashboard stats, bookings, activity, and allows admin event creation and add seats', async () => {
    const user = userEvent.setup();
    eventApi.fetchAdminAnalytics.mockResolvedValue({
      stats: {
        totalEvents: 1,
        totalMovies: 1,
        totalShowtimes: 1,
        totalTheatreSeats: 80,
        availableSeats: 50,
        bookedSeats: 4,
        heldSeats: 0,
        blockedSeats: 0,
        totalBookings: 1,
        confirmedBookings: 1,
        cancelledBookings: 0,
        totalTicketsSold: 4,
        seatOccupancyPct: 5,
        totalRevenue: 800,
      },
      dailyBookings: [{ label: '2026-12-11', bookings: 1, tickets: 4, revenue: 800 }],
      weeklyBookings: [{ label: '2026-W50', bookings: 1, tickets: 4, revenue: 800 }],
      monthlyBookings: [{ label: '2026-12', bookings: 1, tickets: 4, revenue: 800 }],
      movieWiseBookings: [{ label: 'Existing Event', bookings: 1, tickets: 4, revenue: 800 }],
      showtimeWiseBookings: [],
      occupancyByShowtime: [
        {
          showtimeId: 'st-1',
          eventName: 'Existing Event',
          theatreName: 'Main Hall',
          startsAt: futureDate,
          totalSeats: 80,
          availableSeats: 76,
          bookedSeats: 4,
          heldSeats: 0,
          blockedSeats: 0,
          occupancyPct: 5,
        },
      ],
      statusDistribution: { confirmed: 1, cancelled: 0 },
      auditLogs: [],
    });
    eventApi.fetchAdminSeats.mockResolvedValue({
      events: [],
      showtimes: [
        {
          _id: 'st-1',
          theatreName: 'Main Hall',
          startsAt: futureDate,
          event: { _id: 'e1', eventCode: 'ADM-1', name: 'Existing Event' },
          seatConfig: {
            rows: 2,
            seatsPerRow: 3,
            sections: { left: 1, middle: 1, right: 1 },
            categoryPrices: { front: 150, middle: 250, back: 200, corner: 180, premium: 350 },
          },
        },
      ],
      selectedShowtime: {
        _id: 'st-1',
        theatreName: 'Main Hall',
        startsAt: futureDate,
        seatConfig: {
          rows: 2,
          seatsPerRow: 3,
          sections: { left: 1, middle: 1, right: 1 },
          categoryPrices: { front: 150, middle: 250, back: 200, corner: 180, premium: 350 },
        },
      },
      seats: [
        { _id: 's1', seatNumber: 'A1', row: 'A', column: 1, section: 'left', category: 'corner', price: 180, status: 'available' },
      ],
      summary: { totalSeats: 80, availableCount: 76, bookedCount: 4, heldCount: 0, blockedCount: 0 },
      auditLogs: [],
    });
    eventApi.fetchAdminBookings.mockResolvedValue({
      bookings: [
        {
          _id: 'bk-1',
          tickets: 4,
          totalPrice: 800,
          status: 'confirmed',
          bookedAt: new Date().toISOString(),
          user: { name: 'Aarav Kumar', email: 'aarav@example.com' },
          event: { eventCode: 'ADM-1', name: 'Existing Event', venue: 'Main Hall' },
          seats: [{ seatNumber: 'A1', category: 'front', priceAtBooking: 200 }],
        },
      ],
      activeHolds: [],
    });
    eventApi.fetchAdminUsers.mockResolvedValue({
      users: [
        {
          _id: 'u2',
          name: 'Riya Shah',
          email: 'riya@example.com',
          role: 'user',
          isActive: true,
          createdAt: new Date().toISOString(),
          bookingCount: 1,
          lastBookingAt: new Date().toISOString(),
        },
      ],
      stats: { total: 1, active: 1, inactive: 0 },
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    eventApi.fetchAdminUser.mockResolvedValue({
      user: {
        _id: 'u2',
        name: 'Riya Shah',
        email: 'riya@example.com',
        role: 'user',
        isActive: true,
        createdAt: new Date().toISOString(),
      },
      bookings: [],
    });
    eventApi.updateAdminUserStatus.mockResolvedValue({
      user: { _id: 'u2', name: 'Riya Shah', isActive: false },
    });
    eventApi.fetchAdminDashboard.mockResolvedValue({
      stats: {
        totalEvents: 1,
        upcomingEvents: 1,
        totalBookings: 1,
        confirmedBookings: 1,
        cancelledBookings: 0,
        totalTicketsSold: 4,
        availableTickets: 50,
        totalRevenue: 800,
      },
      events: [
        {
          _id: 'e1',
          eventCode: 'ADM-1',
          name: 'Existing Event',
          venue: 'Main Hall',
          category: 'conference',
          startsAt: futureDate,
          ticketPrice: 200,
          totalSeats: 54,
          availableSeats: 50,
        },
      ],
      bookings: [
        {
          _id: 'bk-1',
          tickets: 4,
          totalPrice: 800,
          status: 'confirmed',
          bookedAt: new Date().toISOString(),
          user: { name: 'Aarav Kumar', email: 'aarav@example.com' },
          event: { eventCode: 'ADM-1', name: 'Existing Event' },
        },
      ],
      categoryBreakdown: [
        { category: 'conference', events: 1, availableSeats: 50 },
      ],
      recentActivity: [
        {
          id: 'act-1',
          type: 'booking_confirmed',
          message: 'Aarav Kumar booked 4 ticket(s) for Existing Event',
          timestamp: new Date().toISOString(),
        },
      ],
    });

    eventApi.createEvent.mockResolvedValueOnce({
      _id: 'e2',
      eventCode: 'NEW-1',
      name: 'New Tech Conf',
      venue: 'Expo Center',
      category: 'conference',
      startsAt: futureDate,
      ticketPrice: 600,
      totalSeats: 120,
      availableSeats: 120,
    });

    eventApi.addSeatsToEvent.mockResolvedValueOnce({
      _id: 'e1',
      eventCode: 'ADM-1',
      name: 'Existing Event',
      venue: 'Main Hall',
      category: 'conference',
      startsAt: futureDate,
      ticketPrice: 200,
      totalSeats: 79,
      availableSeats: 75,
    });
    eventApi.uploadAdminEventPoster.mockResolvedValue({
      event: { _id: 'e2', imageUrl: 'http://localhost:5000/uploads/poster.png' },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const eventMatches = await screen.findAllByText('Existing Event');
    expect(eventMatches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('stat-total-events')).toHaveTextContent('1');
    expect(screen.getByTestId('stat-tickets-sold')).toHaveTextContent('4');
    expect(screen.getByTestId('stat-available-tickets')).toHaveTextContent('50');
    expect(screen.getByText('aarav@example.com')).toBeInTheDocument();
    expect(
      screen.getByText(/Aarav Kumar booked 4 ticket\(s\) for Existing Event/i)
    ).toBeInTheDocument();

    for (const section of [
      'Platform Overview',
      'Event Management',
      'Seat Management',
      'Booking Management',
      'User Management',
      'Analytics',
      'Settings',
    ]) {
      expect(
        screen.getByRole('button', { name: new RegExp(section, 'i') })
      ).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: /event management/i }));
    expect(await screen.findByText('Manage Events')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/event code/i), 'NEW-1');
    await user.type(screen.getByLabelText(/event name/i), 'New Tech Conf');
    await user.type(screen.getByLabelText(/venue/i), 'Expo Center');
    await user.selectOptions(screen.getByLabelText(/^category$/i), 'conference');
    await user.type(
      screen.getByLabelText(/date & time/i),
      '2027-08-15T18:00'
    );
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '600');
    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), '120');
    await user.upload(
      screen.getByLabelText(/upload poster/i),
      new File(['poster bytes'], 'poster.png', { type: 'image/png' })
    );

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventApi.createEvent).toHaveBeenCalledTimes(1);
      expect(eventApi.uploadAdminEventPoster).toHaveBeenCalledWith(
        'e2',
        expect.objectContaining({ name: 'poster.png' })
      );
    });

    const row = screen.getAllByText('Existing Event')[0].closest('tr');
    await user.click(within(row).getByRole('button', { name: /unpublish/i }));
    await waitFor(() => {
      expect(eventApi.updateAdminEventStatus).toHaveBeenCalledWith(
        'e1',
        'draft'
      );
    });
    const addSeatsInput = within(row).getByLabelText(/add seats for ADM-1/i);
    await user.type(addSeatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(eventApi.addSeatsToEvent).toHaveBeenCalledWith('e1', 25);
    });

    // Switch to Seat Management and block seat A1.
    await user.click(screen.getByRole('button', { name: /seat management/i }));
    const blockBtn = await screen.findByRole('button', { name: /seat A1.*available/i });
    eventApi.blockAdminSeat.mockResolvedValueOnce({
      seat: { _id: 's1', seatNumber: 'A1', status: 'blocked' },
      summary: { totalSeats: 80, availableCount: 75, bookedCount: 4, heldCount: 0, blockedCount: 1 },
    });
    await user.click(blockBtn);
    await waitFor(() => {
      expect(eventApi.blockAdminSeat).toHaveBeenCalledWith('s1');
    });

    // Verify booking management and account status controls.
    await user.click(screen.getByRole('button', { name: /booking management/i }));
    expect(await screen.findByText('bk-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /user management/i }));
    expect(await screen.findByText('riya@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /view profile/i }));
    expect(await screen.findByText('No booking history for this account.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /confirm deactivation/i })
    );
    await waitFor(() => {
      expect(eventApi.updateAdminUserStatus).toHaveBeenCalledWith('u2', false);
    });

    await user.click(screen.getByRole('button', { name: /analytics/i }));
    expect(await screen.findByText('User registrations over time')).toBeInTheDocument();
    expect(screen.queryByText(/revenue|payment/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('From'), '2026-01-01');
    await user.type(screen.getByLabelText('To'), '2026-01-31');
    await user.click(screen.getByRole('button', { name: /apply date range/i }));
    await waitFor(() => {
      expect(eventApi.fetchAdminAnalytics).toHaveBeenLastCalledWith({
        fromDate: expect.any(String),
        toDate: expect.any(String),
      });
    });
  }, 30000);
});
