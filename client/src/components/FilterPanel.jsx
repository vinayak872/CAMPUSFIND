import { useId } from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import {
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  SORT_OPTIONS,
} from '../utils/constants';

export default function FilterPanel({ filters, onFilterChange, onReset }) {
  const typeId = useId();
  const categoryId = useId();
  const locationId = useId();
  const statusId = useId();
  const sortId = useId();

  const hasActiveFilters = Boolean(
    filters.type ||
      filters.category ||
      filters.location ||
      filters.status ||
      (filters.sort && filters.sort !== 'newest')
  );

  return (
    <section
      aria-label="Filter items"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Filter className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Filters &amp; Sorting</span>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filters
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor={typeId}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Report Type
          </label>
          <select
            id={typeId}
            value={filters.type}
            onChange={(e) => onFilterChange('type', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="lost">Lost Items</option>
            <option value="found">Found Items</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={categoryId}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Category
          </label>
          <select
            id={categoryId}
            value={filters.category}
            onChange={(e) => onFilterChange('category', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Categories</option>
            {ITEM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={locationId}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Campus Location
          </label>
          <select
            id={locationId}
            value={filters.location}
            onChange={(e) => onFilterChange('location', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Locations</option>
            {CAMPUS_LOCATIONS.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={statusId}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Status
          </label>
          <select
            id={statusId}
            value={filters.status}
            onChange={(e) => onFilterChange('status', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="recovered">Recovered</option>
          </select>
        </div>

        <div>
          <label
            htmlFor={sortId}
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Sort By
          </label>
          <select
            id={sortId}
            value={filters.sort || 'newest'}
            onChange={(e) => onFilterChange('sort', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
