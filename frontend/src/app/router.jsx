import { Link, Route, Routes } from 'react-router-dom';
import EventsPage from '../pages/EventsPage.jsx';
import EventDetailsPage from '../pages/EventDetailsPage.jsx';
import SeatSelectionPage from '../pages/SeatSelectionPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import MyBookingsPage from '../pages/MyBookingsPage.jsx';
import AdminDashboardPage from '../pages/AdminDashboardPage.jsx';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import AdminRoute from '../components/AdminRoute.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EventsPage />} />
      <Route path="/events/:id" element={<EventDetailsPage />} />
      <Route path="/showtimes/:showtimeId/seats" element={<SeatSelectionPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <MyBookingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminDashboardPage />
          </AdminRoute>
        }
      />
      <Route
        path="*"
        element={
          <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
            <p className="mt-2 text-sm text-slate-600">
              The page you requested does not exist.
            </p>
            <Link
              to="/"
              className="mt-5 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Back to events
            </Link>
          </div>
        }
      />
    </Routes>
  );
}
