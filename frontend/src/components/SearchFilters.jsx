import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const CATEGORIES = [
  { value: '', label: 'All categories' },
  { value: 'movie', label: 'Movie' },
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
  { value: 'other', label: 'Other' },
];

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
};

export default function SearchFilters({ onSearch, onReset, loading }) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [validationError, setValidationError] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setValidationError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (
      filters.minPrice !== '' &&
      filters.maxPrice !== '' &&
      Number(filters.minPrice) > Number(filters.maxPrice)
    ) {
      setValidationError('Minimum price cannot exceed maximum price.');
      return;
    }

    if (
      filters.fromDate &&
      filters.toDate &&
      filters.fromDate > filters.toDate
    ) {
      setValidationError('From date cannot be after To date.');
      return;
    }

    onSearch(filters);
  };

  const handleClear = () => {
    setFilters(INITIAL_FILTERS);
    setValidationError('');
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      aria-label="Event search and filters"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-name"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Search by event name
          </label>
          <input
            id="filter-name"
            name="name"
            type="text"
            value={filters.name}
            onChange={handleChange}
            placeholder="e.g. Jazz Festival"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          />
        </div>

        <div>
          <label
            htmlFor="filter-venue"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Venue
          </label>
          <input
            id="filter-venue"
            name="venue"
            type="text"
            value={filters.venue}
            onChange={handleChange}
            placeholder="e.g. City Arena"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          />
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
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.value || 'all'} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="filter-minPrice"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Min Price
            </label>
            <input
              id="filter-minPrice"
              name="minPrice"
              type="number"
              min="0"
              value={filters.minPrice}
              onChange={handleChange}
              placeholder="0"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
            />
          </div>
          <div>
            <label
              htmlFor="filter-maxPrice"
              className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Max Price
            </label>
            <input
              id="filter-maxPrice"
              name="maxPrice"
              type="number"
              min="0"
              value={filters.maxPrice}
              onChange={handleChange}
              placeholder="5000"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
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
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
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
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-2 focus:outline-indigo-500"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply Filters
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleClear}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            Reset
          </button>
        </div>
      </div>

      {validationError && (
        <div className="mt-3">
          <ErrorMessage message={validationError} />
        </div>
      )}
    </form>
  );
}
