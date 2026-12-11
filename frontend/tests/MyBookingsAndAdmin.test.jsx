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
  fetchAdminAnalytics: vi.fn(),
  blockAdminSeat: vi.fn(),
  unblockAdminSeat: vi.fn(),
  updateShowtimeLayout: vi.fn(),
  updateShowtimePricing: vi.fn(),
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

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventApi.createEvent).toHaveBeenCalledTimes(1);
    });

    const row = screen.getAllByText('Existing Event')[0].closest('tr');
    const addSeatsInput = within(row).getByLabelText(/add seats for ADM-1/i);
    await user.type(addSeatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(eventApi.addSeatsToEvent).toHaveBeenCalledWith('e1', 25);
    });

    // Switch to Seat Management tab and block seat A1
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

    // Switch to Bookings tab and verify booking search
    await user.click(screen.getByRole('button', { name: /booking management/i }));
    expect(await screen.findByText('bk-1')).toBeInTheDocument();
  });
});
