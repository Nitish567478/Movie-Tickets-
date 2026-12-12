import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import Header from '../src/components/Header.jsx';
import EventsPage from '../src/pages/EventsPage.jsx';
import * as eventApi from '../src/services/eventApi.js';

vi.mock('../src/services/eventApi.js', () => ({
  fetchUpcomingEvents: vi.fn(),
  searchEvents: vi.fn(),
}));

vi.mock('../src/services/authApi.js', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const dayMs = 24 * 60 * 60 * 1000;
const dateSoon = new Date(Date.now() + 2 * dayMs).toISOString();
const dateMid = new Date(Date.now() + 5 * dayMs).toISOString();
const dateLater = new Date(Date.now() + 9 * dayMs).toISOString();

const sampleEvents = [
  {
    _id: 'ev-1',
    eventCode: 'IND-2027-001',
    name: 'Kalki 2898 AD',
    venue: 'PVR Luxe IMAX',
    category: 'movie',
    startsAt: dateLater,
    createdAt: '2026-12-02T10:00:00.000Z',
    ticketPrice: 250,
    totalSeats: 100,
    availableSeats: 80,
    imageUrl: '/posters/kalki-demo.jpg',
  },
  {
    _id: 'ev-2',
    eventCode: 'CON-2027-002',
    name: 'Arijit Live Arena Tour',
    venue: 'NSCI Dome Mumbai',
    category: 'concert',
    startsAt: dateSoon,
    createdAt: '2026-12-05T10:00:00.000Z',
    ticketPrice: 1200,
    totalSeats: 100,
    availableSeats: 35,
    imageUrl: '',
  },
  {
    _id: 'ev-3',
    eventCode: 'THE-2027-003',
    name: 'Mughal-e-Azam Stage Musical',
    venue: 'Jamshed Bhabha Theatre',
    category: 'theatre',
    startsAt: dateMid,
    createdAt: '2026-12-01T10:00:00.000Z',
    ticketPrice: 600,
    totalSeats: 100,
    availableSeats: 4,
    imageUrl: '',
  },
  {
    _id: 'ev-4',
    eventCode: 'SPT-2027-004',
    name: 'Pro Kabaddi Finale',
    venue: 'Gachibowli Indoor Stadium',
    category: 'sports',
    startsAt: dateLater,
    createdAt: '2026-12-08T10:00:00.000Z',
    ticketPrice: 400,
    totalSeats: 100,
    availableSeats: 0,
    imageUrl: '',
  },
];

describe('StagePass Homepage UI/UX Enhancements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders sticky compact navbar with StagePass branding and mobile toggle', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Header />
        </AuthProvider>
      </MemoryRouter>
    );

    const header = screen.getByRole('banner');
    expect(header.className).toMatch(/sticky/);
    expect(screen.getByText('StagePass')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Events' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /log in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register/i })).toBeInTheDocument();

    const toggle = screen.getByRole('button', {
      name: /toggle navigation menu/i,
    });
    await user.click(toggle);
    expect(
      screen.getByRole('navigation', { name: /mobile navigation/i })
    ).toBeInTheDocument();
  });

  it('displays dynamic backend stats in Hero Banner, seat availability indicators, and disables Sold Out button', async () => {
    eventApi.fetchUpcomingEvents.mockResolvedValueOnce({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 4, totalPages: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(
      await screen.findByRole('heading', {
        name: /the world is better when experienced live/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /explore experiences/i })
    ).toBeInTheDocument();

    // Ensure duplicate Category <select> was removed in favor of single Category Navigation
    expect(screen.queryByRole('combobox', { name: /^category$/i })).not.toBeInTheDocument();

    const hero = screen.getByTestId('hero-stats');
    expect(within(hero).getAllByText('4')).toHaveLength(2);
    expect(within(hero).getByText(/upcoming events/i)).toBeInTheDocument();
    expect(within(hero).getByText(/categories represented/i)).toBeInTheDocument();

    expect(screen.getByText('80 / 100 Seats Available')).toBeInTheDocument();
    expect(screen.getByText('High Availability')).toBeInTheDocument();
    expect(screen.getByText('35 / 100 Seats Available')).toBeInTheDocument();
    expect(screen.getByText('Limited Seats')).toBeInTheDocument();
    expect(screen.getByText('4 / 100 Seats Available')).toBeInTheDocument();
    expect(screen.getByText('Almost Sold Out')).toBeInTheDocument();
    expect(screen.getByText('0 / 100 Seats Available')).toBeInTheDocument();

    const soldOutBtn = screen.getByRole('button', { name: /^sold out$/i });
    expect(soldOutBtn).toBeDisabled();
    expect(screen.getAllByRole('link', { name: /view & book/i })).toHaveLength(
      3
    );
  });

  it('supports all 6 Sort By options using actual backend fields', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockResolvedValue({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 4, totalPages: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await screen.findByText('Kalki 2898 AD');

    const getOrderedTitles = () =>
      screen
        .getAllByRole('heading', { level: 2 })
        .filter((h) =>
          [
            'Kalki 2898 AD',
            'Pro Kabaddi Finale',
            'Mughal-e-Azam Stage Musical',
            'Arijit Live Arena Tour',
          ].includes(h.textContent)
        )
        .map((h) => h.textContent);

    const sortSelect = screen.getByLabelText(/sort events by/i);
    await user.selectOptions(sortSelect, 'price_asc');
    expect(getOrderedTitles()).toEqual([
      'Kalki 2898 AD',
      'Pro Kabaddi Finale',
      'Mughal-e-Azam Stage Musical',
      'Arijit Live Arena Tour',
    ]);

    await user.selectOptions(sortSelect, 'price_desc');
    expect(getOrderedTitles()).toEqual([
      'Arijit Live Arena Tour',
      'Mughal-e-Azam Stage Musical',
      'Pro Kabaddi Finale',
      'Kalki 2898 AD',
    ]);

    await user.selectOptions(sortSelect, 'recently_added');
    expect(getOrderedTitles()).toEqual([
      'Pro Kabaddi Finale',
      'Arijit Live Arena Tour',
      'Kalki 2898 AD',
      'Mughal-e-Azam Stage Musical',
    ]);

    await user.selectOptions(sortSelect, 'oldest_added');
    expect(getOrderedTitles()).toEqual([
      'Mughal-e-Azam Stage Musical',
      'Kalki 2898 AD',
      'Arijit Live Arena Tour',
      'Pro Kabaddi Finale',
    ]);
  });

  it('keeps primary search to 3 fields, expands/collapses Advanced Filters preserving values, validates inputs, and supports category chips', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockResolvedValue({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 4, totalPages: 1 },
    });
    eventApi.searchEvents.mockResolvedValue({
      events: [sampleEvents[0]],
      pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <EventsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await screen.findByText('Kalki 2898 AD');

    expect(
      screen.getByPlaceholderText(/search events, movies or venues/i)
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search by venue/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/from date/i)).not.toBeInTheDocument();

    const advToggle = screen.getByRole('button', { name: /advanced filters/i });
    expect(advToggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(advToggle);
    expect(advToggle).toHaveAttribute('aria-expanded', 'true');

    await user.type(screen.getByLabelText(/min price/i), '900');
    await user.type(screen.getByLabelText(/max price/i), '300');
    await user.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText(/minimum price cannot exceed maximum price/i)
    ).toBeInTheDocument();
    expect(eventApi.searchEvents).not.toHaveBeenCalled();

    await user.click(advToggle);
    expect(screen.queryByLabelText(/min price/i)).not.toBeInTheDocument();
    await user.click(advToggle);
    expect(screen.getByLabelText(/min price/i)).toHaveValue(900);
    expect(screen.getByLabelText(/max price/i)).toHaveValue(300);

    await user.click(screen.getByRole('button', { name: /^reset$/i }));
    await user.type(screen.getByLabelText(/from date/i), '2027-06-15');
    await user.type(screen.getByLabelText(/to date/i), '2027-06-10');
    await user.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      screen.getByText(/from date cannot be after to date/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^reset$/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/min price/i)).toHaveValue(null);
      expect(screen.getByLabelText(/from date/i)).toHaveValue('');
    });

    const categoryNav = screen.getByRole('navigation', {
      name: /event categories/i,
    });
    await user.click(within(categoryNav).getByRole('button', { name: /movies/i }));
    await waitFor(() => {
      expect(eventApi.searchEvents).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'movie' })
      );
    });

    const activeBar = screen.getByLabelText(/active filters/i);
    await user.click(
      within(activeBar).getByRole('button', { name: /category: movies/i })
    );
    await waitFor(() => {
      expect(eventApi.fetchUpcomingEvents).toHaveBeenCalled();
    });
  });

  it('shows empty state with Clear Filters button and error state with Retry action', async () => {
    const user = userEvent.setup();
    eventApi.fetchUpcomingEvents.mockRejectedValueOnce(
      new Error('Network error')
    );
    eventApi.fetchUpcomingEvents.mockResolvedValueOnce({
      events: sampleEvents,
      pagination: { page: 1, limit: 9, total: 4, totalPages: 1 },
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

    expect(await screen.findByText(/network error/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Kalki 2898 AD')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search by event name/i), 'NonExistent');
    await user.click(screen.getByRole('button', { name: /^search$/i }));
    expect(
      await screen.findByText(/no upcoming experiences found/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset discovery/i }));
    await waitFor(() => {
      expect(eventApi.fetchUpcomingEvents).toHaveBeenCalledTimes(3);
    });
  });
});
