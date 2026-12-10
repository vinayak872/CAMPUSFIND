import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  PlusCircle,
  Search,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
import ItemCard from '../components/ItemCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import { fetchItems } from '../services/itemService';

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [state, setState] = useState({
    loading: true,
    error: '',
    recentItems: [],
    stats: {
      activeLost: 0,
      activeFound: 0,
      recovered: 0,
    },
  });

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchItems({ limit: 6, sort: 'newest' }, controller.signal),
      fetchItems({ type: 'lost', status: 'active', limit: 1 }, controller.signal),
      fetchItems({ type: 'found', status: 'active', limit: 1 }, controller.signal),
      fetchItems({ status: 'recovered', limit: 1 }, controller.signal),
    ])
      .then(([recentData, lostData, foundData, recoveredData]) => {
        setState({
          loading: false,
          error: '',
          recentItems: recentData.items || [],
          stats: {
            activeLost: lostData.pagination?.total ?? 0,
            activeFound: foundData.pagination?.total ?? 0,
            recovered: recoveredData.pagination?.total ?? 0,
          },
        });
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setState({
          loading: false,
          error:
            err.message ||
            'Could not load campus statistics and recent items from the server.',
          recentItems: [],
          stats: {
            activeLost: 0,
            activeFound: 0,
            recovered: 0,
          },
        });
      });

    return () => controller.abort();
  }, []);

  function handleSearchSubmit(query) {
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/items?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/items');
    }
  }

  const statCards = [
    {
      label: 'Active Lost Reports',
      value: state.stats.activeLost,
      icon: AlertTriangle,
      tone: 'border-amber-200 bg-amber-50/70 text-amber-800',
      iconTone: 'bg-amber-100 text-amber-700',
    },
    {
      label: 'Active Found Items',
      value: state.stats.activeFound,
      icon: PackageCheck,
      tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
      iconTone: 'bg-emerald-100 text-emerald-700',
    },
    {
      label: 'Items Recovered',
      value: state.stats.recovered,
      icon: CheckCircle2,
      tone: 'border-indigo-200 bg-indigo-50/70 text-indigo-800',
      iconTone: 'bg-indigo-100 text-indigo-700',
    },
  ];

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="space-y-3">
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              University Lost &amp; Found Hub
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Find what you lost across campus, faster.
            </h1>
            <p className="text-base leading-relaxed text-slate-600">
              Report lost or found belongings in seconds, discover smart attribute
              matches, and verify ownership claims securely in one place.
            </p>
          </div>

          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onSubmit={handleSearchSubmit}
            onClear={() => setSearchQuery('')}
            placeholder="Search laptops, student IDs, keys, wallets..."
            buttonLabel="Search Items"
          />

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/report?type=lost"
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-100"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report Lost Item
            </Link>
            <Link
              to="/report?type=found"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Report Found Item
            </Link>
            <Link
              to="/items"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Browse All Reports
            </Link>
          </div>
        </div>
      </section>

      {state.error && <AlertBanner variant="error" message={state.error} />}

      <section aria-labelledby="campus-stats-heading" className="space-y-4">
        <h2 id="campus-stats-heading" className="text-lg font-semibold text-slate-900">
          Live Campus Activity
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {statCards.map(({ label, value, icon: Icon, tone, iconTone }) => (
            <div
              key={label}
              className={`flex items-center gap-4 rounded-2xl border p-5 shadow-xs ${tone}`}
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconTone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {state.loading ? '—' : value}
                </p>
                <p className="text-sm font-medium">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="recent-items-heading" className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 id="recent-items-heading" className="text-lg font-semibold text-slate-900">
              Recent Campus Reports
            </h2>
            <p className="text-sm text-slate-500">
              Latest lost and found items reported by students.
            </p>
          </div>
          <Link
            to="/items"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View all
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {state.loading ? (
          <LoadingSpinner label="Loading recent campus items..." />
        ) : state.recentItems.length === 0 ? (
          <EmptyState
            title="No items reported yet"
            description="Be the first to report a lost or found item on campus so others can find or claim it."
            actionLabel="Report an Item"
            actionTo="/report"
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.recentItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
