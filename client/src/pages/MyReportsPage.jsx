import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Edit3,
  PlusCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import ConfirmationModal from '../components/ConfirmationModal';
import EmptyState from '../components/EmptyState';
import ItemCard from '../components/ItemCard';
import LoadingSpinner from '../components/LoadingSpinner';
import Pagination from '../components/Pagination';
import { deleteItem, fetchMyItems, updateItem } from '../services/itemService';

export default function MyReportsPage() {
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const queryKey = `${typeFilter}|${statusFilter}|${page}|${refreshTick}`;

  const [state, setState] = useState({
    loadedKey: '',
    items: [],
    pagination: { total: 0, page: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    error: '',
  });
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [modalState, setModalState] = useState(null);
  const [processing, setProcessing] = useState(false);

  const isLoading = state.loadedKey !== queryKey;

  useEffect(() => {
    const controller = new AbortController();
    const params = { page, limit: 12, sort: 'newest' };
    if (typeFilter) params.type = typeFilter;
    if (statusFilter) params.status = statusFilter;

    fetchMyItems(params, controller.signal)
      .then((data) => {
        setState({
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
        setState({
          loadedKey: queryKey,
          items: [],
          pagination: {
            total: 0,
            page: 1,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          },
          error: err.message || 'Unable to load your reports.',
        });
      });

    return () => controller.abort();
  }, [queryKey, page, typeFilter, statusFilter]);

  async function handleConfirmModal() {
    if (!modalState || processing) return;
    setProcessing(true);
    setFeedback({ type: '', message: '' });

    try {
      if (modalState.action === 'delete') {
        await deleteItem(modalState.item.id);
        setFeedback({
          type: 'success',
          message: `"${modalState.item.title}" has been deleted.`,
        });
      } else if (modalState.action === 'toggleStatus') {
        const nextStatus =
          modalState.item.status === 'active' ? 'recovered' : 'active';
        await updateItem(modalState.item.id, { status: nextStatus });
        setFeedback({
          type: 'success',
          message: `"${modalState.item.title}" marked as ${nextStatus}.`,
        });
      }
      setModalState(null);
      setRefreshTick((prev) => prev + 1);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Action failed. Please try again.',
      });
      setModalState(null);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            My Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Edit details, inspect smart matches, or mark your reported items as recovered.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          New Report
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <label
            htmlFor="my-reports-type"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Type
          </label>
          <select
            id="my-reports-type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="lost">Lost</option>
            <option value="found">Found</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="my-reports-status"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Status
          </label>
          <select
            id="my-reports-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="recovered">Recovered</option>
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
        <LoadingSpinner label="Loading your reports..." />
      ) : state.items.length === 0 ? (
        <EmptyState
          title="No reports match this view"
          description="Submit a lost or found report to get started."
          actionLabel="Report an Item"
          actionTo="/report"
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {state.items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                footerSlot={
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to={`/items/${item.id}`}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Matches
                    </Link>
                    <Link
                      to={`/items/${item.id}/edit`}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        setModalState({ action: 'toggleStatus', item })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {item.status === 'active' ? 'Mark Recovered' : 'Reopen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalState({ action: 'delete', item })}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                }
              />
            ))}
          </div>
          <Pagination pagination={state.pagination} onPageChange={setPage} />
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(modalState)}
        title={
          modalState?.action === 'delete'
            ? 'Delete report?'
            : modalState?.item?.status === 'active'
              ? 'Mark item as recovered?'
              : 'Reopen item report?'
        }
        message={
          modalState?.action === 'delete'
            ? `Are you sure you want to delete "${modalState?.item?.title}"? This cannot be undone.`
            : modalState?.item?.status === 'active'
              ? `Mark "${modalState?.item?.title}" as recovered?`
              : `Reopen "${modalState?.item?.title}" as active?`
        }
        confirmLabel={
          modalState?.action === 'delete'
            ? 'Delete Report'
            : modalState?.item?.status === 'active'
              ? 'Mark Recovered'
              : 'Reopen Item'
        }
        variant={modalState?.action === 'delete' ? 'danger' : 'success'}
        isProcessing={processing}
        onConfirm={handleConfirmModal}
        onCancel={() => setModalState(null)}
      />
    </div>
  );
}
