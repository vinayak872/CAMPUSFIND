const BADGE_STYLES = {
  found: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  lost: 'border-amber-200 bg-amber-50 text-amber-800',
  active: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  recovered: 'border-emerald-300 bg-emerald-100 text-emerald-800',
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  rejected: 'border-rose-200 bg-rose-50 text-rose-700',
};

const BADGE_LABELS = {
  found: 'Found',
  lost: 'Lost',
  active: 'Active',
  recovered: 'Recovered',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function StatusBadge({ value }) {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  const styleClass =
    BADGE_STYLES[normalized] || 'border-slate-200 bg-slate-100 text-slate-700';
  const label = BADGE_LABELS[normalized] || value || 'Unknown';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${styleClass}`}
    >
      {label}
    </span>
  );
}
