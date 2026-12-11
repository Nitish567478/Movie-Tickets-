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
  fetchShowtimeSeats: vi.fn(),
  holdShowtimeSeats: vi.fn(),
  releaseShowtimeSeatHolds: vi.fn(),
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

function buildShowtimeSeatsPayload() {
  return {
    event: {
      _id: 'evt-1',
      eventCode: 'IND-2027-001',
      name: 'Kalki 2898 AD (Demo Screening)',
      venue: 'PVR Luxe IMAX',
      theatreLocation: 'Bengaluru',
      convenienceFee: 25,
    },
    showtime: {
      _id: 'show-1',
      theatreName: 'PVR Luxe IMAX',
      theatreLocation: 'Bengaluru',
      startsAt: futureIso,
      totalSeats: 6,
      availableSeats: 3,
      seatConfig: {
        rows: 2,
        seatsPerRow: 3,
        sections: { left: 1, middle: 1, right: 1 },
        categoryPrices: {
          front: 150,
          middle: 250,
          back: 200,
          corner: 180,
          premium: 350,
        },
        maxSeatsPerBooking: 10,
        holdDurationMinutes: 5,
      },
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
        section: 'right',
        category: 'corner',
        price: 180,
        status: 'booked',
      },
      {
        _id: 's4',
        seatNumber: 'B1',
        row: 'B',
        column: 1,
        section: 'left',
        category: 'corner',
        price: 180,
        status: 'held',
        heldBy: 'other-user',
      },
      {
        _id: 's5',
        seatNumber: 'B2',
        row: 'B',
        column: 2,
        section: 'middle',
        category: 'middle',
        price: 250,
        status: 'available',
      },
      {
        _id: 's6',
        seatNumber: 'B3',
        row: 'B',
        column: 3,
        section: 'right',
        category: 'corner',
        price: 180,
        status: 'blocked',
      },
    ],
    summary: {
      totalSeats: 6,
      availableCount: 3,
      heldCount: 1,
      bookedCount: 1,
      blockedCount: 1,
    },
  };
}

function renderSeatPage(tickets = 2) {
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
    <MemoryRouter initialEntries={[`/showtimes/show-1/seats?tickets=${tickets}`]}>
      <AuthProvider>
        <Routes>
          <Route
            path="/showtimes/:showtimeId/seats"
            element={<SeatSelectionPage />}
          />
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

  it('renders screen, category prices, legend, disables booked/held/blocked seats, and prevents incomplete confirmation', async () => {
    eventApi.fetchShowtimeSeats.mockResolvedValueOnce(
      buildShowtimeSeatsPayload()
    );

    renderSeatPage(2);

    expect(await screen.findByText('SCREEN')).toBeInTheDocument();
    expect(screen.getByText('0 / 2 seats selected')).toBeInTheDocument();

    const pricing = screen.getByText(/seat categories & dynamic pricing/i)
      .parentElement;
    expect(within(pricing).getByText('Front').parentElement).toHaveTextContent(
      '150'
    );
    expect(within(pricing).getByText('Middle').parentElement).toHaveTextContent(
      '250'
    );
    expect(
      within(pricing).getByText('Premium').parentElement
    ).toHaveTextContent('350');

    expect(screen.getByRole('button', { name: /seat A3.*booked/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /seat B1.*held/i })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /seat B3.*blocked/i })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', { name: /confirm & book tickets/i })
    ).toBeDisabled();
  });

  it('enforces exact requested seat count, calculates totals with charges, supports deselecting, and renders confirmation', async () => {
    const user = userEvent.setup();
    eventApi.fetchShowtimeSeats.mockResolvedValueOnce(
      buildShowtimeSeatsPayload()
    );

    eventApi.holdShowtimeSeats
      .mockResolvedValueOnce({
        heldSeats: [{ _id: 's2', seatNumber: 'A2', status: 'held' }],
        holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
      })
      .mockResolvedValueOnce({
        heldSeats: [{ _id: 's5', seatNumber: 'B2', status: 'held' }],
        holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
      })
      .mockResolvedValueOnce({
        heldSeats: [{ _id: 's1', seatNumber: 'A1', status: 'held' }],
        holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
      });

    eventApi.releaseShowtimeSeatHolds.mockResolvedValueOnce({ summary: {} });

    bookingApi.confirmSeatBooking.mockResolvedValueOnce({
      booking: {
        _id: 'BK-IND-101',
        tickets: 2,
        subtotal: 430,
        charges: 25,
        totalPrice: 455,
        status: 'confirmed',
        seats: [
          { seatNumber: 'B2', category: 'middle', priceAtBooking: 250 },
          { seatNumber: 'A1', category: 'corner', priceAtBooking: 180 },
        ],
      },
      availableSeats: 1,
    });

    renderSeatPage(2);

    await user.click(await screen.findByRole('button', { name: /seat A2/i }));
    expect(screen.getByText('1 / 2 seats selected')).toBeInTheDocument();
    // Still disabled because 1 < 2 requested
    expect(
      screen.getByRole('button', { name: /confirm & book tickets/i })
    ).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /seat B2/i }));
    expect(screen.getByText('2 / 2 seats selected')).toBeInTheDocument();
    expect(screen.getByTestId('total-booking-amount')).toHaveTextContent('425'); // 150 + 250 + 25 fee

    // Trying to select a 3rd seat while 2/2 are selected should be blocked client-side
    await user.click(screen.getByRole('button', { name: /seat A1/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/deselect a seat/i);

    // Deselect A2 and pick A1 instead
    await user.click(screen.getByRole('button', { name: /seat A2/i }));
    await waitFor(() => {
      expect(eventApi.releaseShowtimeSeatHolds).toHaveBeenCalledWith(
        'show-1',
        ['s2']
      );
    });
    await user.click(screen.getByRole('button', { name: /seat A1/i }));

    expect(screen.getByText('2 / 2 seats selected')).toBeInTheDocument();
    expect(screen.getByTestId('total-booking-amount')).toHaveTextContent('455'); // 250 + 180 + 25 fee

    const confirmBtn = screen.getByRole('button', {
      name: /confirm & book tickets/i,
    });
    expect(confirmBtn).not.toBeDisabled();
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(bookingApi.confirmSeatBooking).toHaveBeenCalledWith({
        showtimeId: 'show-1',
        seatIds: ['s5', 's1'],
        requestedQuantity: 2,
      });
    });

    expect(await screen.findByText(/booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/BK-IND-101/i)).toBeInTheDocument();
  });

  it('shows booking error and refreshes seat layout when confirmation fails', async () => {
    const user = userEvent.setup();
    eventApi.fetchShowtimeSeats.mockResolvedValue(buildShowtimeSeatsPayload());
    eventApi.holdShowtimeSeats.mockResolvedValueOnce({
      heldSeats: [{ _id: 's2', seatNumber: 'A2', status: 'held' }],
      holdExpiresAt: new Date(Date.now() + 300000).toISOString(),
    });
    bookingApi.confirmSeatBooking.mockRejectedValueOnce(
      new Error('Seat A2 was taken by another user')
    );

    renderSeatPage(1);

    await user.click(await screen.findByRole('button', { name: /seat A2/i }));
    await user.click(
      await screen.findByRole('button', { name: /confirm & book tickets/i })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /seat A2 was taken/i
    );
    await waitFor(() => {
      expect(eventApi.fetchShowtimeSeats).toHaveBeenCalledTimes(2);
    });
  });
});
