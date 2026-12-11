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
  fetchEventSeats: vi.fn(),
  updateEventSeatLayout: vi.fn(),
  updateEventSeatPricing: vi.fn(),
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

  it('allows admin to create an event and add seats in AdminDashboardPage', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockResolvedValueOnce({
      events: [
        {
          _id: 'e1',
          eventCode: 'ADM-1',
          name: 'Existing Event',
          venue: 'Main Hall',
          category: 'conference',
          startsAt: futureDate,
          ticketPrice: 200,
          availableSeats: 50,
        },
      ],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });

    eventApi.createEvent.mockResolvedValueOnce({
      _id: 'e2',
      eventCode: 'NEW-1',
      name: 'New Tech Conf',
      venue: 'Expo Center',
      category: 'conference',
      startsAt: futureDate,
      ticketPrice: 600,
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
      availableSeats: 75,
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Existing Event')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'NEW-1');
    await user.type(screen.getByLabelText(/event name/i), 'New Tech Conf');
    await user.type(screen.getByLabelText(/venue/i), 'Expo Center');
    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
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
    expect(await screen.findByText('New Tech Conf')).toBeInTheDocument();

    const row = screen.getByText('Existing Event').closest('tr');
    const addSeatsInput = within(row).getByLabelText(/add seats for ADM-1/i);
    await user.type(addSeatsInput, '25');
    await user.click(within(row).getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(eventApi.addSeatsToEvent).toHaveBeenCalledWith('e1', 25);
    });
    expect(await screen.findByText('75')).toBeInTheDocument();
  });

  it('allows admin to inspect seat summary and update future category pricing', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockResolvedValueOnce({
      events: [
        {
          _id: 'e1',
          eventCode: 'MOV-1',
          name: 'Movie Screening',
          venue: 'IMAX',
          category: 'movie',
          startsAt: futureDate,
          ticketPrice: 150,
          availableSeats: 70,
        },
      ],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });

    eventApi.fetchEventSeats.mockResolvedValueOnce({
      event: { _id: 'e1', eventCode: 'MOV-1', name: 'Movie Screening', ticketPrice: 150 },
      seatConfig: {
        rows: 8,
        seatsPerRow: 10,
        sections: { left: 2, middle: 6, right: 2 },
        categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
        maxSeatsPerBooking: 10,
        holdDurationMinutes: 5,
      },
      seats: [],
      summary: { totalSeats: 80, availableCount: 70, heldCount: 2, bookedCount: 8 },
    });

    eventApi.updateEventSeatPricing.mockResolvedValueOnce({
      event: { _id: 'e1', eventCode: 'MOV-1', name: 'Movie Screening', ticketPrice: 220, availableSeats: 70 },
      summary: { totalSeats: 80, availableCount: 70, heldCount: 2, bookedCount: 8 },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminDashboardPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /seats & pricing/i }));
    expect(await screen.findByText(/theatre seat layout & pricing/i)).toBeInTheDocument();
    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();

    const frontPriceInput = screen.getByLabelText(/front price/i);
    await user.clear(frontPriceInput);
    await user.type(frontPriceInput, '220');

    await user.click(screen.getByRole('button', { name: /update future prices only/i }));

    await waitFor(() => {
      expect(eventApi.updateEventSeatPricing).toHaveBeenCalledWith('e1', {
        front: 220,
        middle: 250,
        back: 200,
        corner: 180,
      });
    });
  });
});
