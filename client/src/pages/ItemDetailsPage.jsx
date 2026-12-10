import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  MapPin,
  Palette,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import CategoryIcon from '../components/CategoryIcon';
import ConfirmationModal from '../components/ConfirmationModal';
import EmptyState from '../components/EmptyState';
import LoadingSpinner from '../components/LoadingSpinner';
import MatchScore from '../components/MatchScore';
import StatusBadge from '../components/StatusBadge';
import useAuth from '../hooks/useAuth';
import { submitClaim } from '../services/claimService';
import {
  deleteItem,
  fetchItemById,
  fetchItemMatches,
  updateItem,
} from '../services/itemService';
import { formatDate } from '../utils/formatters';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const claimDescId = useId();
  const routeToast = location.state?.toast || '';

  const [imgFailed, setImgFailed] = useState(false);
  const [state, setState] = useState({
    loadedId: '',
    item: null,
    matches: [],
    scoreLabel: '',
    error: '',
  });

  const [ownershipDescription, setOwnershipDescription] = useState('');
  const [claimSubmitting, setClaimSubmitting] = useState(false);
  const [claimFeedback, setClaimFeedback] = useState({ type: '', message: '' });

  const [modalAction, setModalAction] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  const isLoading = state.loadedId !== id;

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      fetchItemById(id, controller.signal),
      fetchItemMatches(id, controller.signal).catch(() => ({
        matches: [],
        scoreLabel: '',
      })),
    ])
      .then(([itemData, matchesData]) => {
        setState({
          loadedId: id,
          item: itemData.item,
          matches: matchesData.matches || [],
          scoreLabel:
            matchesData.scoreLabel ||
            'Matching score (0-100) based on shared attributes, not a probability of ownership',
          error: '',
        });
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setState({
          loadedId: id,
          item: null,
          matches: [],
          scoreLabel: '',
          error: err.message || 'Unable to load item details.',
        });
      });

    return () => controller.abort();
  }, [id]);

  async function handleClaimSubmit(event) {
    event.preventDefault();
    if (claimSubmitting) return;
    setClaimFeedback({ type: '', message: '' });

    const trimmed = ownershipDescription.trim();
    if (trimmed.length < 10) {
      setClaimFeedback({
        type: 'error',
        message:
          'Please provide at least 10 characters describing specific proof of ownership.',
      });
      return;
    }

    setClaimSubmitting(true);
    try {
      await submitClaim({ itemId: id, ownershipDescription: trimmed });
      setOwnershipDescription('');
      setClaimFeedback({
        type: 'success',
        message:
          'Your ownership claim has been submitted! You can track its status in Claim Management.',
      });
    } catch (err) {
      setClaimFeedback({
        type: 'error',
        message: err.message || 'Failed to submit claim.',
      });
    } finally {
      setClaimSubmitting(false);
    }
  }

  async function handleConfirmOwnerAction() {
    if (!modalAction || !state.item || actionLoading) return;
    setActionLoading(true);
    setActionError('');

    try {
      if (modalAction === 'delete') {
        await deleteItem(state.item.id);
        setModalAction(null);
        navigate('/my-reports', { replace: true });
        return;
      }

      const nextStatus =
        state.item.status === 'active' ? 'recovered' : 'active';
      const updated = await updateItem(state.item.id, { status: nextStatus });
      setState((prev) => ({ ...prev, item: updated.item }));
      setModalAction(null);
    } catch (err) {
      setActionError(err.message || 'Action failed.');
      setModalAction(null);
    } finally {
      setActionLoading(false);
    }
  }

  if (isLoading) {
    return <LoadingSpinner label="Loading item details..." />;
  }

  if (state.error || !state.item) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner variant="error" message={state.error || 'Item not found.'} />
        <Link
          to="/items"
          className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Browse Items
        </Link>
      </div>
    );
  }

  const item = state.item;
  const isOwner = Boolean(
    user?.id && String(item.reportedBy?.id) === String(user.id)
  );
  const canClaim = item.status === 'active' && !isOwner;
  const showImage = Boolean(item.imageUrl && !imgFailed);

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/items"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to all items
        </Link>
      </div>

      {routeToast && <AlertBanner variant="success" message={routeToast} />}
      <AlertBanner variant="error" message={actionError} />

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="grid lg:grid-cols-5">
          <div className="border-b border-slate-200 bg-slate-50 lg:col-span-2 lg:border-r lg:border-b-0">
            {showImage ? (
              <img
                src={item.imageUrl}
                alt={item.title}
                onError={() => setImgFailed(true)}
                className="h-72 w-full object-cover lg:h-full"
              />
            ) : (
              <div
                className={`flex h-72 w-full flex-col items-center justify-center gap-3 lg:h-full ${
                  item.type === 'found'
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-amber-50 text-amber-600'
                }`}
              >
                <CategoryIcon category={item.category} className="h-16 w-16" />
                <span className="text-sm font-semibold">{item.category}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-3">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={item.type} />
                <StatusBadge value={item.status} />
              </div>

              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {item.title}
              </h1>

              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                {item.description}
              </p>

              <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                <div className="flex items-center gap-2 text-slate-700">
                  <Tag className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <dt className="font-medium text-slate-500">Category:</dt>
                  <dd>{item.category}</dd>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Palette className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <dt className="font-medium text-slate-500">Color:</dt>
                  <dd>{item.color}</dd>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <dt className="font-medium text-slate-500">Location:</dt>
                  <dd>{item.location}</dd>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <dt className="font-medium text-slate-500">
                    Date {item.type === 'found' ? 'Found' : 'Lost'}:
                  </dt>
                  <dd>{formatDate(item.date)}</dd>
                </div>
                {item.reportedBy?.name && (
                  <div className="flex items-center gap-2 text-slate-700 sm:col-span-2">
                    <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    <dt className="font-medium text-slate-500">Reported by:</dt>
                    <dd>{item.reportedBy.name}</dd>
                  </div>
                )}
              </dl>
            </div>

            {isOwner && (
              <div className="mt-6 flex flex-wrap gap-2.5 border-t border-slate-100 pt-5">
                <Link
                  to={`/items/${item.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-4 w-4" aria-hidden="true" />
                  Edit Report
                </Link>
                <button
                  type="button"
                  onClick={() => setModalAction('toggleStatus')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {item.status === 'active'
                    ? 'Mark as Recovered'
                    : 'Reopen as Active'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalAction('delete')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {canClaim && (
        <section
          aria-labelledby="claim-item-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="claim-item-heading" className="text-lg font-semibold text-slate-900">
                {item.type === 'found'
                  ? 'Is this your belonging? Submit an ownership claim'
                  : 'Found this item? Submit a claim with your proof'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {item.type === 'found'
                  ? 'Your description is kept private and shared only with the finder to verify ownership.'
                  : 'Your proof is kept private and shared only with the person who reported this item.'}
              </p>
            </div>
          </div>

          {!isAuthenticated ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm text-slate-700">
                Please log in to submit a private ownership claim.
              </p>
              <Link
                to="/login"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Log In to Claim
              </Link>
            </div>
          ) : (
            <form onSubmit={handleClaimSubmit} className="mt-5 space-y-4">
              {claimFeedback.message && (
                <AlertBanner
                  variant={claimFeedback.type === 'success' ? 'success' : 'error'}
                  message={claimFeedback.message}
                />
              )}

              <div>
                <label
                  htmlFor={claimDescId}
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Private Ownership Proof{' '}
                  <span aria-hidden="true" className="text-rose-600">*</span>
                </label>
                <textarea
                  id={claimDescId}
                  name="ownershipDescription"
                  rows={3}
                  required
                  minLength={10}
                  maxLength={1000}
                  value={ownershipDescription}
                  onChange={(e) => setOwnershipDescription(e.target.value)}
                  placeholder={
                    item.type === 'found'
                      ? 'Describe unique identifiers only the owner would know (e.g., wallpaper, initials, contents inside, serial ending)...'
                      : 'Provide proof or details confirming you have or found this item (e.g., matching marks, where it is kept, how to verify)...'
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={claimSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {claimSubmitting ? 'Submitting Claim...' : 'Submit Ownership Claim'}
              </button>
            </form>
          )}
        </section>
      )}

      <section aria-labelledby="matches-heading" className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600" aria-hidden="true" />
            <h2 id="matches-heading" className="text-lg font-semibold text-slate-900">
              Suggested Potential Matches
            </h2>
          </div>
          <p className="text-xs text-slate-500">{state.scoreLabel}</p>
        </div>

        {state.matches.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No high-scoring matches found yet"
            description={`When an active ${
              item.type === 'lost' ? 'found' : 'lost'
            } report scores 60+ points against this item's attributes, it will appear here.`}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {state.matches.map((match) => (
              <article
                key={match.item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge value={match.item.type} />
                      <StatusBadge value={match.item.status} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDate(match.item.date)}
                    </span>
                  </div>

                  <div>
                    <Link
                      to={`/items/${match.item.id}`}
                      className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {match.item.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                      {match.item.description}
                    </p>
                  </div>

                  <MatchScore
                    score={match.matchingScore}
                    maxScore={match.maxScore}
                    reasons={match.reasons}
                  />
                </div>

                <Link
                  to={`/items/${match.item.id}`}
                  className="inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Inspect Matched Item
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmationModal
        isOpen={Boolean(modalAction)}
        title={
          modalAction === 'delete'
            ? 'Delete this item report?'
            : item.status === 'active'
              ? 'Mark item as recovered?'
              : 'Reopen item as active?'
        }
        message={
          modalAction === 'delete'
            ? 'This action permanently removes your report from CampusFind.'
            : item.status === 'active'
              ? 'Marking this item recovered indicates it has been returned to its owner.'
              : 'Reopening this item makes it active again in browse results and matching.'
        }
        confirmLabel={
          modalAction === 'delete'
            ? 'Delete Report'
            : item.status === 'active'
              ? 'Mark Recovered'
              : 'Reopen Item'
        }
        variant={modalAction === 'delete' ? 'danger' : 'success'}
        isProcessing={actionLoading}
        onConfirm={handleConfirmOwnerAction}
        onCancel={() => setModalAction(null)}
      />
    </div>
  );
}
