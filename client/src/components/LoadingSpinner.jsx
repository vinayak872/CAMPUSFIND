import { Loader2 } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

export default function LoadingSpinner({
  label = 'Loading...',
  size = 'md',
  className = '',
}) {
  const iconSize = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-2 py-8 text-slate-600 ${className}`}
    >
      <Loader2
        className={`${iconSize} animate-spin text-indigo-600`}
        aria-hidden="true"
      />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
}
