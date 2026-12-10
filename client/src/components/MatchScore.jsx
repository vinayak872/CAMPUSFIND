import { Sparkles } from 'lucide-react';

export default function MatchScore({
  score,
  maxScore = 100,
  reasons = [],
}) {
  const safeScore = Math.max(0, Math.min(maxScore, Number(score) || 0));
  const percentage = Math.round((safeScore / maxScore) * 100);

  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          Matching Score
        </span>
        <span className="text-sm font-bold text-indigo-700">
          {safeScore} / {maxScore}
        </span>
      </div>

      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-indigo-100"
        role="progressbar"
        aria-valuenow={safeScore}
        aria-valuemin={0}
        aria-valuemax={maxScore}
        aria-label={`Matching score ${safeScore} out of ${maxScore}`}
      >
        <div
          className="h-full rounded-full bg-indigo-600 transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>

      {reasons.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {reasons.map((reason) => (
            <li
              key={reason}
              className="rounded-md border border-indigo-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
