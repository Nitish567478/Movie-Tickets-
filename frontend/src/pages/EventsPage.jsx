import { useCallback, useEffect, useMemo, useState } from 'react';
import EventCard from '../components/EventCard.jsx';
import SearchFilters, {
  INITIAL_EVENT_FILTERS,
} from '../components/SearchFilters.jsx';
import LoadingState from '../components/LoadingState.jsx';
import { fetchUpcomingEvents, searchEvents } from '../services/eventApi.js';
import {
  localDateEndToIso,
  localDateStartToIso,
} from '../utils/formatters.js';

const PAGE_LIMIT = 9;

const QUICK_CATEGORIES = [
  { value: '', label: 'All Events' },
  { value: 'movie', label: 'Movies' },
  { value: 'concert', label: 'Concerts' },
  { value: 'conference', label: 'Conferences' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'upcoming', label: 'Upcoming Events First' },
  { value: 'recently_added', label: 'Recently Added' },
  { value: 'oldest_added', label: 'Oldest Added' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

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

function hasAnyFilter(filters) {
  return Object.values(filters || {}).some(
    (val) => val !== undefined && val !== null && String(val).trim() !== ''
  );
}

function getCreatedTimestamp(event) {
  const raw = event.createdAt || event.startsAt;
  const ms = new Date(raw).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [filters, setFilters] = useState(INITIAL_EVENT_FILTERS);
  const [sortBy, setSortBy] = useState('recommended');
  const [heroStats, setHeroStats] = useState({
    totalUpcoming: 0,
    categoriesCount: 0,
  });
  const [suggestions, setSuggestions] = useState({ names: [], venues: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const updateDiscoveryMetadata = useCallback(
    (loadedEvents, loadedPagination, filtering) => {
      if (!filtering) {
        const categoriesSet = new Set(
          loadedEvents.map((e) => e.category).filter(Boolean)
        );
        setHeroStats({
          totalUpcoming: loadedPagination?.total ?? loadedEvents.length,
          categoriesCount: categoriesSet.size,
        });
      }

      setSuggestions((prev) => {
        const nameSet = new Set(prev.names);
        const venueSet = new Set(prev.venues);
        loadedEvents.forEach((ev) => {
          if (ev.name) nameSet.add(ev.name);
          if (ev.venue) venueSet.add(ev.venue);
        });
        return {
          names: Array.from(nameSet),
          venues: Array.from(venueSet),
        };
      });
    },
    []
  );

  const loadEvents = useCallback(
    async (page = 1, nextFilters = null) => {
      setLoading(true);
      setError('');
      try {
        const filtering = Boolean(nextFilters && hasAnyFilter(nextFilters));
        const data = filtering
          ? await searchEvents(buildApiSearchParams(nextFilters, page))
          : await fetchUpcomingEvents({ page, limit: PAGE_LIMIT });

        const loadedEvents = data.events || [];
        const loadedPagination = data.pagination || {
          page,
          limit: PAGE_LIMIT,
          total: loadedEvents.length,
          totalPages: loadedEvents.length > 0 ? 1 : 0,
        };

        setEvents(loadedEvents);
        setPagination(loadedPagination);
        updateDiscoveryMetadata(loadedEvents, loadedPagination, filtering);
      } catch (err) {
        setError(err.message || 'Unable to load upcoming events.');
      } finally {
        setLoading(false);
      }
    },
    [updateDiscoveryMetadata]
  );

  useEffect(() => {
    loadEvents(1, null);
  }, [loadEvents]);

  const handleSearch = (nextFilters) => {
    const normalized = { ...INITIAL_EVENT_FILTERS, ...nextFilters };
    setFilters(normalized);
    loadEvents(1, hasAnyFilter(normalized) ? normalized : null);
  };

  const handleReset = () => {
    setFilters(INITIAL_EVENT_FILTERS);
    setSortBy('recommended');
    loadEvents(1, null);
  };

  const handleCategoryShortcut = (categoryValue) => {
    const nextFilters = { ...filters, category: categoryValue };
    setFilters(nextFilters);
    loadEvents(1, hasAnyFilter(nextFilters) ? nextFilters : null);
  };

  const handlePageChange = (nextPage) => {
    loadEvents(nextPage, hasAnyFilter(filters) ? filters : null);
  };

  const handleExploreClick = () => {
    const section = document.getElementById('explore-events');
    if (section && typeof section.scrollIntoView === 'function') {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const sortedEvents = useMemo(() => {
    const list = [...events];
    if (sortBy === 'upcoming') {
      return list.sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      );
    }
    if (sortBy === 'recently_added') {
      return list.sort(
        (a, b) => getCreatedTimestamp(b) - getCreatedTimestamp(a)
      );
    }
    if (sortBy === 'oldest_added') {
      return list.sort(
        (a, b) => getCreatedTimestamp(a) - getCreatedTimestamp(b)
      );
    }
    if (sortBy === 'price_asc') {
      return list.sort((a, b) => (a.ticketPrice || 0) - (b.ticketPrice || 0));
    }
    if (sortBy === 'price_desc') {
      return list.sort((a, b) => (b.ticketPrice || 0) - (a.ticketPrice || 0));
    }
    return list;
  }, [events, sortBy]);

  const totalCount = pagination.total ?? sortedEvents.length;

  return (
    <section className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 via-purple-700 to-indigo-900 px-6 py-7 text-white shadow-sm sm:px-9 sm:py-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-white/10 blur-2xl"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-violet-100">
              StagePass Live Discovery
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Discover Events. Experience More.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-violet-100 sm:text-base">
              Explore concerts, movies, conferences, sports and unforgettable
              experiences. Find your next event and book your tickets
              effortlessly.
            </p>
            <div className="mt-5">
              <button
                type="button"
                onClick={handleExploreClick}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-violet-800 shadow-xs transition-colors hover:bg-violet-50 focus:outline-2 focus:outline-offset-2 focus:outline-white"
              >
                <span>Explore Events</span>
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
            </div>
          </div>

          <div
            data-testid="hero-stats"
            className="grid grid-cols-2 gap-3 sm:max-w-xs lg:w-72"
          >
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <p className="text-2xl font-extrabold text-white">
                {heroStats.totalUpcoming}
              </p>
              <p className="mt-0.5 text-xs font-medium text-violet-100">
                Upcoming Events
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-xs">
              <p className="text-lg font-extrabold text-white">
                {heroStats.categoriesCount}{' '}
                {heroStats.categoriesCount === 1 ? 'Category' : 'Categories'}
              </p>
              <p className="mt-0.5 text-xs font-medium text-violet-100">
                Available Now
              </p>
            </div>
          </div>
        </div>
      </div>

      <nav
        aria-label="Event categories"
        className="flex flex-wrap items-center gap-2"
      >
        {QUICK_CATEGORIES.map((cat) => {
          const isActive = filters.category === cat.value;
          return (
            <button
              key={cat.value || 'all'}
              type="button"
              onClick={() => handleCategoryShortcut(cat.value)}
              aria-pressed={isActive}
              className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-violet-700 bg-violet-700 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </nav>

      <SearchFilters
        filters={filters}
        onSearch={handleSearch}
        onReset={handleReset}
        loading={loading}
        suggestions={suggestions}
      />

      {error && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center">
          <p role="alert" className="text-sm font-medium text-rose-800">
            {error}
          </p>
          <button
            type="button"
            onClick={() =>
              loadEvents(
                pagination.page || 1,
                hasAnyFilter(filters) ? filters : null
              )
            }
            className="shrink-0 rounded-xl border border-rose-300 bg-white px-4 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            Try Again
          </button>
        </div>
      )}

      <div id="explore-events" className="space-y-4 pt-1">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Explore Events
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Find the perfect event for your next experience.
              {!loading && (
                <span className="ml-2 font-medium text-violet-700">
                  Showing {sortedEvents.length} of {totalCount}{' '}
                  {totalCount === 1 ? 'event' : 'events'}.
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="events-sort"
              className="text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Sort by
            </label>
            <select
              id="events-sort"
              aria-label="Sort events by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingState variant="cards" message="Loading upcoming events..." />
        ) : sortedEvents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-10 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <svg
                aria-hidden="true"
                className="h-6 w-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.25 5.25a7.5 7.5 0 0011.4 11.4z"
                />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              No upcoming events found
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting your search keywords, venue, price range, or clearing
              filters.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-4 rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-800"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {sortedEvents.map((event) => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 sm:flex-row">
                <p className="text-sm text-slate-600">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} events)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => handlePageChange(pagination.page - 1)}
                    className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => handlePageChange(pagination.page + 1)}
                    className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
