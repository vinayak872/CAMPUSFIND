import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  Inbox,
  PlusCircle,
  Search,
  ShieldCheck,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import useAuth from '../hooks/useAuth';
import { fetchMyClaims, fetchReceivedClaims } from '../services/claimService';
import { fetchMyItems } from '../services/itemService';
import { formatDate } from '../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();
  const [state, setState] = useState({
    loading: true,
    error: '',
    myItems: [],
    myItemsTotal: 0,
    activeReportsCount: 0,
    myClaims: [],
    myClaimsTotal: 0,
    receivedClaims: [],
    pendingReceivedCount: 0,
  });

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchMyItems({ limit: 4, sort: 'newest' }, controller.signal),
      fetchMyItems({ status: 'active', limit: 1 }, controller.signal),
      fetchMyClaims({ limit: 4 }, controller.signal),
      fetchReceivedClaims({ limit: 4 }, controller.signal),
      fetchReceivedClaims({ status: 'pending', limit: 1 }, controller.signal),
    ])
      .then(
        ([
          myItemsData,
          activeMyItemsData,
          myClaimsData,
          receivedData,
          pendingReceivedData,
        ]) => {
          setState({
            loading: false,
            error: '',
            myItems: myItemsData.items || [],
            myItemsTotal: myItemsData.pagination?.total ?? 0,
            activeReportsCount: activeMyItemsData.pagination?.total ?? 0,
            myClaims: myClaimsData.claims || [],
            myClaimsTotal: myClaimsData.pagination?.total ?? 0,
            receivedClaims: receivedData.claims || [],
            pendingReceivedCount: pendingReceivedData.pagination?.total ?? 0,
          });
        }
      )
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.message || 'Unable to load your dashboard activity.',
        }));
      });

    return () => controller.abort();
  }, []);

  const summaryCards = [
    {
      label: 'My Reports',
      value: state.myItemsTotal,
      sub: `${state.activeReportsCount} active`,
      to: '/my-reports',
      icon: ClipboardList,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Submitted Claims',
      value: state.myClaimsTotal,
      sub: 'Claims you filed',
      to: '/claims?tab=submitted',
      icon: ShieldCheck,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending Claims to Review',
      value: state.pendingReceivedCount,
      sub: 'On your found items',
      to: '/claims?tab=received',
      icon: Inbox,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your lost &amp; found reports, review ownership claims, and manage recoveries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/items"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Browse Items
          </Link>
          <Link
            to="/report"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Report Item
          </Link>
        </div>
      </div>

      <AlertBanner variant="error" message={state.error} />

      {state.loading ? (
        <LoadingSpinner label="Loading your dashboard..." />
      ) : (
        <>
          <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-3">
            {summaryCards.map(({ label, value, sub, to, icon: Icon, tone }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{value}</p>
                  <p className="text-sm font-semibold text-slate-700">{label}</p>
                  <p className="text-xs text-slate-500">{sub}</p>
                </div>
              </Link>
            ))}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section
              aria-labelledby="dash-reports-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="dash-reports-heading" className="text-base font-semibold text-slate-900">
                  Recent Reports
                </h2>
                <Link
                  to="/my-reports"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Manage all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {state.myItems.length === 0 ? (
                <EmptyState
                  title="No reports submitted yet"
                  description="Report a lost or found item to start tracking matches."
                  actionLabel="Report an Item"
                  actionTo="/report"
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {state.myItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/items/${item.id}`}
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {item.location} · {formatDate(item.date)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <StatusBadge value={item.type} />
                        <StatusBadge value={item.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="dash-claims-heading"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 id="dash-claims-heading" className="text-base font-semibold text-slate-900">
                  Recent Claims Activity
                </h2>
                <Link
                  to="/claims"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Open Claims
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {state.receivedClaims.length === 0 && state.myClaims.length === 0 ? (
                <EmptyState
                  title="No claims activity yet"
                  description="Claims you submit or receive on your found items will appear here."
                  actionLabel="Browse Found Items"
                  actionTo="/items?type=found"
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {state.receivedClaims.map((claim) => (
                    <li
                      key={`rec-${claim.id}`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          to="/claims?tab=received"
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          Received claim on {claim.item?.title || 'Found Item'}
                        </Link>
                        <p className="text-xs text-slate-500">
                          From {claim.claimant?.name || 'Student'} ·{' '}
                          {formatDate(claim.createdAt)}
                        </p>
                      </div>
                      <StatusBadge value={claim.status} />
                    </li>
                  ))}
                  {state.myClaims.map((claim) => (
                    <li
                      key={`sub-${claim.id}`}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          to="/claims?tab=submitted"
                          className="block truncate text-sm font-semibold text-slate-900 hover:text-indigo-600"
                        >
                          Your claim for {claim.item?.title || 'Item'}
                        </Link>
                        <p className="text-xs text-slate-500">
                          Submitted {formatDate(claim.createdAt)}
                        </p>
                      </div>
                      <StatusBadge value={claim.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
