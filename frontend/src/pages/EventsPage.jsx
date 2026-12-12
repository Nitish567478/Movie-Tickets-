import { useCallback, useEffect, useMemo, useState } from 'react';
import EventCard from '../components/EventCard.jsx';
import HomeHeroSlider from '../components/HomeHeroSlider.jsx';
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
  { value: 'upcoming', label: 'Upcoming First' },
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
  const ms = new Date(event.createdAt).getTime();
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
    <div className="experience-atlas">
      <div className="atlas-shell">
        <HomeHeroSlider
          upcomingCount={heroStats.totalUpcoming}
          categoriesCount={heroStats.categoriesCount}
          onExplore={handleExploreClick}
          onSelectCategory={handleCategoryShortcut}
        />

        <nav className="atlas-category-nav" aria-label="Event categories">
          <p className="atlas-category-nav__label">Find your scene</p>
          <div className="atlas-category-nav__list">
            {QUICK_CATEGORIES.map((category, index) => {
              const isActive = filters.category === category.value;
              return (
                <button
                  key={category.value || 'all'}
                  type="button"
                  onClick={() => handleCategoryShortcut(category.value)}
                  aria-pressed={isActive}
                  className={`atlas-category-nav__item ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  <span>{category.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <SearchFilters
          filters={filters}
          onSearch={handleSearch}
          onReset={handleReset}
          loading={loading}
          suggestions={suggestions}
        />

        {error && (
          <div className="atlas-error">
            <p role="alert">{error}</p>
            <button
              type="button"
              onClick={() =>
                loadEvents(
                  pagination.page || 1,
                  hasAnyFilter(filters) ? filters : null
                )
              }
            >
              Try again
            </button>
          </div>
        )}

        <section id="explore-events" className="atlas-listing">
          <div className="atlas-listing__heading">
            <div>
              <p className="atlas-kicker atlas-kicker--small">
                The Experience Atlas
              </p>
              <h2 className="atlas-listing__title">
                What&apos;s worth experiencing
              </h2>
              <p className="atlas-listing__description">
                Explore the moments, performances and events coming your way.
              </p>
            </div>

            <div className="atlas-listing__tools">
              {!loading && (
                <p className="atlas-result-count" aria-live="polite">
                  Showing {sortedEvents.length} of {totalCount}{' '}
                  {totalCount === 1 ? 'experience' : 'experiences'}
                </p>
              )}
              <label htmlFor="events-sort" className="atlas-sort__label">
                Sort
              </label>
              <select
                id="events-sort"
                aria-label="Sort events by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="atlas-sort"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <LoadingState variant="cards" message="Loading upcoming events..." />
          ) : sortedEvents.length === 0 ? (
            <div className="atlas-empty-state">
              <p className="atlas-empty-state__index">No. 00</p>
              <h2>No upcoming experiences found</h2>
              <p>
                Try another search or reset your filters to explore all upcoming
                events.
              </p>
              <button type="button" onClick={handleReset}>
                Reset discovery
              </button>
            </div>
          ) : (
            <>
              {sortedEvents[0] && (
                <div className="atlas-feature-grid">
                  <EventCard event={sortedEvents[0]} featured />
                  {sortedEvents.length > 1 && (
                    <div className="atlas-feature-grid__support">
                      {sortedEvents.slice(1, 3).map((event) => (
                        <EventCard
                          key={event._id}
                          event={event}
                          compact
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {sortedEvents.length > 3 && (
                <div className="atlas-event-grid">
                  {sortedEvents.slice(3).map((event) => (
                    <EventCard key={event._id} event={event} />
                  ))}
                </div>
              )}

              {pagination.totalPages > 1 && (
                <div className="atlas-pagination">
                  <p>
                    Page {pagination.page} of {pagination.totalPages} (
                    {pagination.total} experiences)
                  </p>
                  <div>
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => handlePageChange(pagination.page - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => handlePageChange(pagination.page + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
