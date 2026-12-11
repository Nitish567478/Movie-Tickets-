import { useEffect, useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

export const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'movie', label: 'Movies' },
  { value: 'concert', label: 'Concerts' },
  { value: 'conference', label: 'Conferences' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

export const INITIAL_EVENT_FILTERS = {
  name: '',
  venue: '',
  category: '',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
};

const FILTER_LABELS = {
  name: 'Event',
  venue: 'Venue',
  category: 'Category',
  minPrice: 'Min Price',
  maxPrice: 'Max Price',
  fromDate: 'From',
  toDate: 'To',
};

const ADVANCED_KEYS = ['minPrice', 'maxPrice', 'fromDate', 'toDate'];

export default function SearchFilters({
  filters: externalFilters,
  onSearch,
  onReset,
  loading = false,
  suggestions = { names: [], venues: [] },
}) {
  const [filters, setFilters] = useState(
    externalFilters || INITIAL_EVENT_FILTERS
  );
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (externalFilters) {
      setFilters(externalFilters);
    }
  }, [externalFilters]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setValidationError('');
  };

  const handleClearField = (field) => {
    const updated = { ...filters, [field]: '' };
    setFilters(updated);
    setValidationError('');
    if (externalFilters) {
      onSearch(updated);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const minVal = filters.minPrice !== '' ? Number(filters.minPrice) : null;
    const maxVal = filters.maxPrice !== '' ? Number(filters.maxPrice) : null;

    if ((minVal !== null && minVal < 0) || (maxVal !== null && maxVal < 0)) {
      setValidationError('Prices cannot be negative.');
      setAdvancedOpen(true);
      return;
    }

    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      setValidationError('Minimum price cannot exceed maximum price.');
      setAdvancedOpen(true);
      return;
    }

    if (
      filters.fromDate &&
      filters.toDate &&
      filters.fromDate > filters.toDate
    ) {
      setValidationError('From date cannot be after To date.');
      setAdvancedOpen(true);
      return;
    }

    onSearch(filters);
  };

  const handleClear = () => {
    setFilters(INITIAL_EVENT_FILTERS);
    setValidationError('');
    onReset();
  };

  const advancedActiveCount = ADVANCED_KEYS.filter(
    (key) => String(filters[key] || '').trim() !== ''
  ).length;

  const activeEntries = Object.entries(filters).filter(
    ([, value]) =>
      value !== undefined && value !== null && String(value).trim() !== ''
  );

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
      aria-label="Event search and filters"
    >
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div>
          <label
            htmlFor="filter-name"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Search by event name
          </label>
          <div className="relative mt-1.5">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
            <input
              id="filter-name"
              name="name"
              type="text"
              list="stagepass-event-suggestions"
              value={filters.name}
              onChange={handleChange}
              placeholder="Search movies, concerts and events..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
            />
            {filters.name && (
              <button
                type="button"
                aria-label="Clear event name"
                onClick={() => handleClearField('name')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                &times;
              </button>
            )}
            <datalist id="stagepass-event-suggestions">
              {(suggestions.names || []).map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-venue"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Venue
          </label>
          <div className="relative mt-1.5">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <input
              id="filter-venue"
              name="venue"
              type="text"
              list="stagepass-venue-suggestions"
              value={filters.venue}
              onChange={handleChange}
              placeholder="Search by venue..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
            />
            {filters.venue && (
              <button
                type="button"
                aria-label="Clear venue"
                onClick={() => handleClearField('venue')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                &times;
              </button>
            )}
            <datalist id="stagepass-venue-suggestions">
              {(suggestions.venues || []).map((venue) => (
                <option key={venue} value={venue} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Category
          </label>
          <select
            id="filter-category"
            name="category"
            value={filters.category}
            onChange={handleChange}
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
          >
            {CATEGORY_OPTIONS.map((cat) => (
              <option key={cat.value || 'all'} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={advancedOpen}
          aria-controls="advanced-filters-panel"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800"
        >
          <svg
            aria-hidden="true"
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          <span>Advanced Filters</span>
          {advancedActiveCount > 0 && (
            <span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-violet-700 px-1 text-[10px] font-bold text-white">
              {advancedActiveCount}
            </span>
          )}
          <svg
            aria-hidden="true"
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              advancedOpen ? 'rotate-180' : ''
            }`}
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

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={handleClear}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            Reset
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-violet-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply Filters
          </button>
        </div>
      </div>

      {advancedOpen && (
        <div
          id="advanced-filters-panel"
          className="mt-4 grid grid-cols-1 gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label
              htmlFor="filter-minPrice"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Min Price
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500"
              >
                ₹
              </span>
              <input
                id="filter-minPrice"
                name="minPrice"
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={handleChange}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-7 pr-2.5 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-maxPrice"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Max Price
            </label>
            <div className="relative mt-1.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500"
              >
                ₹
              </span>
              <input
                id="filter-maxPrice"
                name="maxPrice"
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={handleChange}
                placeholder="5000"
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-7 pr-2.5 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-fromDate"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              From Date
            </label>
            <input
              id="filter-fromDate"
              name="fromDate"
              type="date"
              value={filters.fromDate}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
            />
          </div>

          <div>
            <label
              htmlFor="filter-toDate"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              To Date
            </label>
            <input
              id="filter-toDate"
              name="toDate"
              type="date"
              value={filters.toDate}
              onChange={handleChange}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 transition-colors focus:border-violet-600 focus:outline-2 focus:outline-violet-600"
            />
          </div>
        </div>
      )}

      {activeEntries.length > 0 && (
        <div
          className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
          aria-label="Active filters"
        >
          <span className="text-xs font-medium text-slate-500">
            Active filters:
          </span>
          {activeEntries.map(([key, value]) => {
            const displayValue =
              key === 'category'
                ? CATEGORY_OPTIONS.find((c) => c.value === value)?.label || value
                : key === 'minPrice' || key === 'maxPrice'
                  ? `₹${value}`
                  : value;

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleClearField(key)}
                className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-800 transition-colors hover:bg-violet-100"
              >
                <span>
                  {FILTER_LABELS[key]}: {displayValue}
                </span>
                <span aria-hidden="true">&times;</span>
              </button>
            );
          })}
        </div>
      )}

      {validationError && (
        <div className="mt-3">
          <ErrorMessage message={validationError} />
        </div>
      )}
    </form>
  );
}
