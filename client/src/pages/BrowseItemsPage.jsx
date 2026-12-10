import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
import FilterPanel from '../components/FilterPanel';
import ItemCard from '../components/ItemCard';
import LoadingSpinner from '../components/LoadingSpinner';
import Pagination from '../components/Pagination';
import SearchBar from '../components/SearchBar';
import useDebounce from '../hooks/useDebounce';
import { fetchItems } from '../services/itemService';

export default function BrowseItemsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  const filters = useMemo(
    () => ({
      search: urlSearch,
      type: searchParams.get('type') || '',
      category: searchParams.get('category') || '',
      location: searchParams.get('location') || '',
      status: searchParams.get('status') || '',
      sort: searchParams.get('sort') || 'newest',
      page: Number.parseInt(searchParams.get('page') || '1', 10) || 1,
    }),
    [searchParams, urlSearch]
  );

  const updateSearchParams = useCallback(
    (updates) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, val] of Object.entries(updates)) {
            if (val) {
              next.set(key, String(val));
            } else {
              next.delete(key);
            }
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Sync debounced typing into URL search params without firing API calls on every keystroke
  useEffect(() => {
    if (debouncedSearch !== urlSearch) {
      updateSearchParams({ search: debouncedSearch, page: '1' });
    }
  }, [debouncedSearch, urlSearch, updateSearchParams]);

  const queryParams = useMemo(() => {
    const params = {
      page: filters.page,
      limit: 9,
      sort: filters.sort || 'newest',
    };
    if (filters.search) params.search = filters.search;
    if (filters.type) params.type = filters.type;
    if (filters.category) params.category = filters.category;
    if (filters.location) params.location = filters.location;
    if (filters.status) params.status = filters.status;
    return params;
  }, [filters]);

  const queryKey = JSON.stringify(queryParams);

  const [result, setResult] = useState({
    loadedKey: '',
    items: [],
    pagination: {
      total: 0,
      page: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
    error: '',
  });

  const isLoading = result.loadedKey !== queryKey;

  useEffect(() => {
    const controller = new AbortController();

    fetchItems(queryParams, controller.signal)
      .then((data) => {
        setResult({
          loadedKey: queryKey,
          items: data.items || [],
          pagination: data.pagination || {
            total: 0,
            page: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
          error: '',
        });
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setResult({
          loadedKey: queryKey,
          items: [],
          pagination: {
            total: 0,
            page: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
          error: err.message || 'Failed to load items.',
        });
      });

    return () => controller.abort();
  }, [queryKey, queryParams]);

  function handleFilterChange(field, value) {
    updateSearchParams({ [field]: value, page: '1' });
  }

  function handleResetFilters() {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  }

  function handlePageChange(nextPage) {
    updateSearchParams({ page: String(nextPage) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Browse Lost &amp; Found Items
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search across reported campus belongings or narrow results by location and category.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          Report Item
        </Link>
      </div>

      <SearchBar
        value={searchInput}
        onChange={setSearchInput}
        onSubmit={(val) => updateSearchParams({ search: val.trim(), page: '1' })}
        onClear={() => {
          setSearchInput('');
          updateSearchParams({ search: '', page: '1' });
        }}
      />

      <FilterPanel
        filters={filters}
        onFilterChange={handleFilterChange}
        onReset={handleResetFilters}
      />

      {result.error && <AlertBanner variant="error" message={result.error} />}

      {isLoading ? (
        <LoadingSpinner label="Searching campus items..." />
      ) : result.items.length === 0 ? (
        <EmptyState
          title="No matching items found"
          description="Try clearing a filter or searching with broader keywords."
          actionLabel="Reset Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <>
          <div className="flex items-center justify-between text-sm text-slate-600">
            <p>
              Showing <span className="font-semibold text-slate-900">{result.items.length}</span> of{' '}
              <span className="font-semibold text-slate-900">{result.pagination.total}</span> reports
            </p>
            <p>
              Page {result.pagination.page} of {result.pagination.totalPages}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>

          <Pagination
            pagination={result.pagination}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
}
