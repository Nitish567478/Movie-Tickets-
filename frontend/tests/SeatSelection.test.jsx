import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import SeatSelectionPage from '../src/pages/SeatSelectionPage.jsx';
import * as eventApi from '../src/services/eventApi.js';
import * as bookingApi from '../src/services/bookingApi.js';
import * as authApi from '../src/services/authApi.js';

vi.mock('../src/services/eventApi.js', () => ({
  fetchEventSeats: vi.fn(),
  holdEventSeats: vi.fn(),
  releaseEventSeatHolds: vi.fn(),
}));

vi.mock('../src/services/bookingApi.js', () => ({
  confirmSeatBooking: vi.fn(),
}));

vi.mock('../src/services/authApi.js', () => ({
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  fetchCurrentUser: vi.fn(),
}));

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

function buildSampleLayoutResponse() {
  return {
    event: {
      _id: 'evt-1',
      eventCode: 'MOV-2027-001',
      name: 'Spider-Man: Beyond the Spider-Verse',
      venue: 'IMAX 3D Dome Cinema',
      category: 'movie',
      startsAt: futureIso,
      durationMinutes: 145,
      availableSeats: 4,
    },
    seatConfig: {
      rows: 2,
      seatsPerRow: 4,
      sections: { left: 1, middle: 2, right: 1 },
      categoryPrices: { front: 150, middle: 250, back: 200, corner: 180 },
      maxSeatsPerBooking: 10,
      holdDurationMinutes: 5,
    },
    seats: [
      {
        _id: 's1',
        seatNumber: 'A1',
        row: 'A',
        column: 1,
        section: 'left',
        category: 'corner',
        price: 180,
        status: 'available',
      },
      {
        _id: 's2',
        seatNumber: 'A2',
        row: 'A',
        column: 2,
        section: 'middle',
        category: 'front',
        price: 150,
        status: 'available',
      },
      {
        _id: 's3',
        seatNumber: 'A3',
        row: 'A',
        column: 3,
        section: 'middle',
        category: 'front',
        price: 150,
        status: 'booked',
      },
      {
        _id: 's4',
        seatNumber: 'A4',
        row: 'A',
        column: 4,
        section: 'right',
        category: 'corner',
        price: 180,
        status: 'held',
        heldBy: 'other-user',
      },
      {
        _id: 's5',
        seatNumber: 'B1',
        row: 'B',
        column: 1,
        section: 'left',
        category: 'corner',
        price: 180,
        status: 'available',
      },
      {
        _id: 's6',
        seatNumber: 'B2',
        row: 'B',
        column: 2,
        section: 'middle',
        category: 'middle',
        price: 250,
        status: 'available',
      },
    ],
    summary: { totalSeats: 6, availableCount: 4, heldCount: 1, bookedCount: 1 },
  };
}

function renderSeatPageAsUser() {
  window.localStorage.setItem('stagepass_token', 'user-jwt');
  window.localStorage.setItem(
    'stagepass_user',
    JSON.stringify({ id: 'u1', name: 'Aarav', email: 'a@b.com', role: 'user' })
  );
  authApi.fetchCurrentUser.mockResolvedValueOnce({
    id: 'u1',
    name: 'Aarav',
    email: 'a@b.com',
    role: 'user',
  });

  return render(
    <MemoryRouter initialEntries={['/events/evt-1/seats']}>
      <AuthProvider>
        <Routes>
          <Route path="/events/:eventId/seats" element={<SeatSelectionPage />} />
          <Route path="/login" element={<div>Login Page</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('SeatSelectionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders screen indicator, category prices, legend, and disables booked and other-held seats', async () => {
    eventApi.fetchEventSeats.mockResolvedValueOnce(buildSampleLayoutResponse());

    renderSeatPageAsUser();

    expect(await screen.findByText('SCREEN')).toBeInTheDocument();
    const pricingSection = screen.getByText(/seat categories & dynamic pricing/i).parentElement;
    expect(within(pricingSection).getByText('Front').parentElement).toHaveTextContent(/150/);
    expect(within(pricingSection).getByText('Middle').parentElement).toHaveTextContent(/250/);
    expect(within(pricingSection).getByText('Back').parentElement).toHaveTextContent(/200/);
    expect(within(pricingSection).getByText('Corner').parentElement).toHaveTextContent(/180/);

    expect(screen.getByRole('button', { name: /seat A3.*booked/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /seat A4.*held/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /seat A2.*available/i })).not.toBeDisabled();

    expect(
      screen.getByRole('button', { name: /confirm & book tickets/i })
    ).toBeDisabled();
  });

  it('selects and deselects seats, updates live total, and confirms booking', async () => {
    const user = userEvent.setup();
    eventApi.fetchEventSeats.mockResolvedValueOnce(buildSampleLayoutResponse());

    eventApi.holdEventSeats.mockResolvedValueOnce({
      heldSeats: [{ _id: 's2', seatNumber: 'A2', category: 'front', price: 150, status: 'held' }],
      holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
    });
    eventApi.holdEventSeats.mockResolvedValueOnce({
      heldSeats: [{ _id: 's6', seatNumber: 'B2', category: 'middle', price: 250, status: 'held' }],
      holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
    });
    eventApi.releaseEventSeatHolds.mockResolvedValueOnce({ summary: {} });

    bookingApi.confirmSeatBooking.mockResolvedValueOnce({
      booking: {
        _id: 'book-99',
        tickets: 1,
        totalPrice: 250,
        status: 'confirmed',
        seats: [
          { seatNumber: 'B2', category: 'middle', priceAtBooking: 250 },
        ],
      },
      availableSeats: 3,
    });

    renderSeatPageAsUser();

    const seatA2 = await screen.findByRole('button', { name: /seat A2/i });
    const seatB2 = screen.getByRole('button', { name: /seat B2/i });

    await user.click(seatA2);
    expect(await screen.findByText(/A2 - front - ₹150/i)).toBeInTheDocument();

    await user.click(seatB2);
    expect(await screen.findByText(/B2 - middle - ₹250/i)).toBeInTheDocument();
    expect(screen.getByTestId('total-seats-count')).toHaveTextContent('2');
    expect(screen.getByTestId('total-booking-amount')).toHaveTextContent('400');

    // Deselect A2
    await user.click(screen.getByRole('button', { name: /seat A2/i }));
    await waitFor(() => {
      expect(eventApi.releaseEventSeatHolds).toHaveBeenCalledWith('evt-1', ['s2']);
    });
    expect(screen.getByTestId('total-seats-count')).toHaveTextContent('1');
    expect(screen.getByTestId('total-booking-amount')).toHaveTextContent('250');

    // Confirm booking
    const confirmBtn = screen.getByRole('button', {
      name: /confirm & book tickets/i,
    });
    expect(confirmBtn).not.toBeDisabled();
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(bookingApi.confirmSeatBooking).toHaveBeenCalledWith('evt-1', ['s6']);
    });
    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/book-99/i)).toBeInTheDocument();
  });

  it('displays booking error and refreshes seating layout when confirmation fails', async () => {
    const user = userEvent.setup();
    eventApi.fetchEventSeats.mockResolvedValue(buildSampleLayoutResponse());
    eventApi.holdEventSeats.mockResolvedValueOnce({
      heldSeats: [{ _id: 's2', seatNumber: 'A2', category: 'front', price: 150, status: 'held' }],
      holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
    });
    bookingApi.confirmSeatBooking.mockRejectedValueOnce(
      new Error('Seat A2 is no longer available')
    );

    renderSeatPageAsUser();

    await user.click(await screen.findByRole('button', { name: /seat A2/i }));
    await user.click(
      await screen.findByRole('button', { name: /confirm & book tickets/i })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /seat A2 is no longer available/i
    );
    await waitFor(() => {
      expect(eventApi.fetchEventSeats).toHaveBeenCalledTimes(2);
    });
  });
});
