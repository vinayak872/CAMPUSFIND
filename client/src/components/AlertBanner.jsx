import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const VARIANT_CONFIG = {
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-900',
    iconColor: 'text-rose-600',
    Icon: AlertCircle,
    role: 'alert',
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    iconColor: 'text-emerald-600',
    Icon: CheckCircle2,
    role: 'status',
  },
  info: {
    container: 'border-indigo-200 bg-indigo-50 text-indigo-900',
    iconColor: 'text-indigo-600',
    Icon: Info,
    role: 'status',
  },
};

export default function AlertBanner({ variant = 'info', message, className = '' }) {
  if (!message) return null;
  const { container, iconColor, Icon, role } =
    VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;

  return (
    <div
      role={role}
      className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${container} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
