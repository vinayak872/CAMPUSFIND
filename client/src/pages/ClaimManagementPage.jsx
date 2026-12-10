import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Inbox, Mail, ShieldCheck, X } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import ConfirmationModal from '../components/ConfirmationModal';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import Pagination from '../components/Pagination';
import StatusBadge from '../components/StatusBadge';
import {
  fetchMyClaims,
  fetchReceivedClaims,
  updateClaimStatus,
} from '../services/claimService';
import { formatDate } from '../utils/formatters';

export default function ClaimManagementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    searchParams.get('tab') === 'submitted' ? 'submitted' : 'received';

  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const queryKey = `${activeTab}|${statusFilter}|${page}|${refreshTick}`;

  const [state, setState] = useState({
    loadedKey: '',
    claims: [],
    pagination: { total: 0, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    error: '',
  });
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [decisionModal, setDecisionModal] = useState(null);
  const [processing, setProcessing] = useState(false);

  const isLoading = state.loadedKey !== queryKey;

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, limit: 12 };
    if (statusFilter) params.status = statusFilter;

    const request =
      activeTab === 'received'
        ? fetchReceivedClaims(params, controller.signal)
        : fetchMyClaims(params, controller.signal);

    request
      .then((data) => {
        setState({
          loadedKey: queryKey,
          claims: data.claims || [],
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
        setState({
          loadedKey: queryKey,
          claims: [],
          pagination: {
            total: 0,
            page: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
          error: err.message || 'Unable to load claims.',
        });
      });

    return () => controller.abort();
  }, [queryKey, activeTab, page, statusFilter]);

  function handleTabChange(nextTab) {
    setStatusFilter('');
    setPage(1);
    setSearchParams({ tab: nextTab }, { replace: true });
  }

  async function handleConfirmDecision() {
    if (!decisionModal || processing) return;
    setProcessing(true);
    setFeedback({ type: '', message: '' });

    try {
      const data = await updateClaimStatus(
        decisionModal.claim.id,
        decisionModal.nextStatus
      );
      const extraNote =
        data.rejectedOtherClaims > 0
          ? ` (${data.rejectedOtherClaims} competing pending claim${
              data.rejectedOtherClaims === 1 ? '' : 's'
            } automatically rejected.)`
          : '';
      setFeedback({
        type: 'success',
        message: `${data.message || `Claim ${decisionModal.nextStatus}.`}${extraNote}`,
      });
      setDecisionModal(null);
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Could not update claim status.',
      });
      setDecisionModal(null);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Claim Management
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review ownership claims received on your found items or track claims you submitted.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div role="tablist" aria-label="Claim views" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'received'}
            onClick={() => handleTabChange('received')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'received'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Inbox className="h-4 w-4" aria-hidden="true" />
            Received Claims
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'submitted'}
            onClick={() => handleTabChange('submitted')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'submitted'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            My Submitted Claims
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="claims-status-filter"
            className="text-xs font-medium text-slate-600"
          >
            Filter Status:
          </label>
          <select
            id="claims-status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {feedback.message && (
        <AlertBanner
          variant={feedback.type === 'success' ? 'success' : 'error'}
          message={feedback.message}
        />
      )}
      {state.error && <AlertBanner variant="error" message={state.error} />}

      {isLoading ? (
        <LoadingSpinner label="Loading claims..." />
      ) : state.claims.length === 0 ? (
        <EmptyState
          icon={activeTab === 'received' ? Inbox : ShieldCheck}
          title={
            activeTab === 'received'
              ? 'No claims received yet'
              : 'No claims submitted yet'
          }
          description={
            activeTab === 'received'
              ? 'When another student claims one of your found items, their verification details will appear here.'
              : 'Browse active found items and submit an ownership claim when you spot your belonging.'
          }
          actionLabel={
            activeTab === 'received' ? 'Report a Found Item' : 'Browse Found Items'
          }
          actionTo={activeTab === 'received' ? '/report?type=found' : '/items?type=found'}
        />
      ) : (
        <div className="space-y-4">
          {state.claims.map((claim) => {
            const isPending = claim.status === 'pending';
            const canDecide = activeTab === 'received' && isPending;

            return (
              <article
                key={claim.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge value={claim.status} />
                      {claim.item?.status && (
                        <StatusBadge value={claim.item.status} />
                      )}
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">
                      <Link
                        to={`/items/${claim.item?.id}`}
                        className="hover:text-indigo-600"
                      >
                        {claim.item?.title || 'Found Item'}
                      </Link>
                    </h2>
                    <p className="text-xs text-slate-500">
                      {claim.item?.location ? `${claim.item.location} · ` : ''}
                      Submitted {formatDate(claim.createdAt)}
                      {activeTab === 'received' && claim.claimant?.name
                        ? ` by ${claim.claimant.name}`
                        : ''}
                    </p>
                  </div>

                  {canDecide && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDecisionModal({ claim, nextStatus: 'approved' })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Approve Claim
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDecisionModal({ claim, nextStatus: 'rejected' })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                    Ownership Verification Description
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">
                    {claim.ownershipDescription}
                  </p>
                </div>

                {activeTab === 'received' &&
                  claim.status === 'approved' &&
                  claim.claimant?.email && (
                    <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Contact approved claimant at{' '}
                        <a
                          href={`mailto:${claim.claimant.email}`}
                          className="font-semibold underline"
                        >
                          {claim.claimant.email}
                        </a>
                      </span>
                    </div>
                  )}
              </article>
            );
          })}
          <Pagination pagination={state.pagination} onPageChange={setPage} />
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(decisionModal)}
        title={
          decisionModal?.nextStatus === 'approved'
            ? 'Approve this ownership claim?'
            : 'Reject this ownership claim?'
        }
        message={
          decisionModal?.nextStatus === 'approved'
            ? `Approving this claim marks "${
                decisionModal?.claim?.item?.title || 'this item'
              }" as recovered and automatically rejects any other pending claims for it.`
            : `Rejecting this claim declines the request for "${
                decisionModal?.claim?.item?.title || 'this item'
              }" while keeping the item active.`
        }
        confirmLabel={
          decisionModal?.nextStatus === 'approved'
            ? 'Approve Claim'
            : 'Reject Claim'
        }
        variant={decisionModal?.nextStatus === 'approved' ? 'success' : 'danger'}
        isProcessing={processing}
        onConfirm={handleConfirmDecision}
        onCancel={() => setDecisionModal(null)}
      />
    </div>
  );
}
