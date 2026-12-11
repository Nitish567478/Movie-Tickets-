import { useCallback, useEffect, useState } from 'react';
import EventCard from '../components/EventCard.jsx';
import SearchFilters from '../components/SearchFilters.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { fetchUpcomingEvents, searchEvents } from '../services/eventApi.js';
import {
  localDateEndToIso,
  localDateStartToIso,
} from '../utils/formatters.js';

const PAGE_LIMIT = 9;

function buildApiSearchParams(filters, page) {
  const params = { page, limit: PAGE_LIMIT };
  if (filters.name?.trim()) params.name = filters.name.trim();
  if (filters.venue?.trim()) params.venue = filters.venue.trim();
  if (filters.category) params.category = filters.category;
  if (filters.fromDate) params.fromDate = localDateStartToIso(filters.fromDate);
  if (filters.toDate) params.toDate = localDateEndToIso(filters.toDate);
  if (filters.minPrice !== '') params.minPrice = filters.minPrice;
  if (filters.maxPrice !== '') params.maxPrice = filters.maxPrice;
  return params;
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [activeFilters, setActiveFilters] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (page = 1, filters = null) => {
    setLoading(true);
    setError('');
    try {
      const data = filters
        ? await searchEvents(buildApiSearchParams(filters, page))
        : await fetchUpcomingEvents({ page, limit: PAGE_LIMIT });

      setEvents(data.events || []);
      setPagination(
        data.pagination || { page, limit: PAGE_LIMIT, total: 0, totalPages: 0 }
      );
    } catch (err) {
      setError(err.message || 'Unable to load upcoming events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents(1, null);
  }, [loadEvents]);

  const handleSearch = (filters) => {
    const hasFilter = Object.values(filters).some(
      (val) => val !== undefined && val !== null && String(val).trim() !== ''
    );
    const nextFilters = hasFilter ? filters : null;
    setActiveFilters(nextFilters);
    loadEvents(1, nextFilters);
  };

  const handleReset = () => {
    setActiveFilters(null);
    loadEvents(1, null);
  };

  const handlePageChange = (nextPage) => {
    loadEvents(nextPage, activeFilters);
  };

  return (
    <section className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-700 to-indigo-900 p-6 text-white shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Upcoming Events
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-indigo-100 sm:text-base">
          Browse concerts, conferences, sports, and theatre shows. Seat counts
          update live and bookings are confirmed atomically.
        </p>
      </div>

      <SearchFilters
        onSearch={handleSearch}
        onReset={handleReset}
        loading={loading}
      />

      <ErrorMessage message={error} />

      {loading ? (
        <LoadingState message="Loading upcoming events..." />
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            No upcoming events found
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Try adjusting your search keywords or clearing filters.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
              <p className="text-sm text-slate-600">
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} events)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => handlePageChange(pagination.page - 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => handlePageChange(pagination.page + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
