import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import EventsPage from '../src/pages/EventsPage.jsx';
import EventDetailsPage from '../src/pages/EventDetailsPage.jsx';
import * as eventApi from '../src/services/eventApi.js';
import * as authApi from '../src/services/authApi.js';

vi.mock('../src/services/eventApi.js', () => ({
  fetchUpcomingEvents: vi.fn(),
  searchEvents: vi.fn(),
  fetchEventById: vi.fn(),
}));

vi.mock('../src/services/authApi.js', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

describe('EventsPage and EventDetailsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders upcoming events with posters and filters via search', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockResolvedValueOnce({
      events: [
        {
          _id: 'e1',
          eventCode: 'MUS-1',
          name: 'Summer Jazz Night',
          venue: 'City Arena',
          category: 'movie',
          startsAt: futureDate,
          ticketPrice: 500,
          availableSeats: 40,
          imageUrl: '/posters/spider-verse.jpg',
        },
      ],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    eventApi.searchEvents.mockResolvedValueOnce({
      events: [],
      pagination: { page: 1, limit: 9, total: 0, totalPages: 0 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Summer Jazz Night')).toBeInTheDocument();
    expect(screen.getByText(/40 seats left/i)).toBeInTheDocument();
    expect(screen.getByAltText('Summer Jazz Night poster')).toHaveAttribute(
      'src',
      '/posters/spider-verse.jpg'
    );

    await user.type(screen.getByLabelText(/search by event name/i), 'Tech');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventApi.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Tech' })
      );
    });

    expect(
      await screen.findByText(/no upcoming events found/i)
    ).toBeInTheDocument();
  });

  it('disables Confirm Booking button when event is sold out or already started', async () => {
    eventApi.fetchEventById.mockResolvedValueOnce({
      _id: 'e-sold',
      eventCode: 'SOLD-1',
      name: 'Sold Out Show',
      venue: 'Main Hall',
      category: 'concert',
      startsAt: futureDate,
      ticketPrice: 300,
      availableSeats: 0,
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/events/e-sold']}>
        <AuthProvider>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const soldOutBtn = await screen.findByRole('button', { name: /sold out/i });
    expect(soldOutBtn).toBeDisabled();
    unmount();

    eventApi.fetchEventById.mockResolvedValueOnce({
      _id: 'e-past',
      eventCode: 'PAST-1',
      name: 'Past Show',
      venue: 'Main Hall',
      category: 'concert',
      startsAt: pastDate,
      ticketPrice: 300,
      availableSeats: 15,
    });

    render(
      <MemoryRouter initialEntries={['/events/e-past']}>
        <AuthProvider>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    const startedBtn = await screen.findByRole('button', {
      name: /event started/i,
    });
    expect(startedBtn).toBeDisabled();
  });

  it('displays description, duration, and navigates to seat selection page on Confirm Booking click', async () => {
    const user = userEvent.setup();
    eventApi.fetchEventById.mockResolvedValueOnce({
      _id: 'e1',
      eventCode: 'CON-1',
      name: 'Rock Concert',
      description: 'An unforgettable night of live rock music.',
      venue: 'Arena',
      category: 'concert',
      startsAt: futureDate,
      durationMinutes: 135,
      ticketPrice: 400,
      availableSeats: 80,
      seatConfig: {
        categoryPrices: { front: 400, middle: 600, back: 500, corner: 450 },
      },
    });

    render(
      <MemoryRouter initialEntries={['/events/e1']}>
        <AuthProvider>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route
              path="/events/:eventId/seats"
              element={<div>Seat Selection Page Loaded</div>}
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/unforgettable night of live rock music/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/135 mins/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /confirm booking/i })
    );

    expect(
      await screen.findByText('Seat Selection Page Loaded')
    ).toBeInTheDocument();
  });
});
