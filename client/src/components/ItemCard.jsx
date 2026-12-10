import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Palette, User } from 'lucide-react';
import { formatDate } from '../utils/formatters';
import CategoryIcon from './CategoryIcon';
import StatusBadge from './StatusBadge';

export default function ItemCard({ item, footerSlot = null }) {
  const [imgFailed, setImgFailed] = useState(false);
  const isFound = item.type === 'found';

  const placeholderTint = isFound
    ? 'bg-emerald-50 text-emerald-600'
    : 'bg-amber-50 text-amber-600';

  const showImage = Boolean(item.imageUrl && !imgFailed);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md">
      <Link to={`/items/${item.id}`} className="block focus:outline-none">
        <div className="relative h-44 w-full overflow-hidden border-b border-slate-100 bg-slate-50">
          {showImage ? (
            <img
              src={item.imageUrl}
              alt={item.title}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col items-center justify-center gap-2 ${placeholderTint}`}
            >
              <CategoryIcon category={item.category} className="h-11 w-11" />
              <span className="text-xs font-medium opacity-80">
                {item.category}
              </span>
            </div>
          )}

          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <StatusBadge value={item.type} />
            <StatusBadge value={item.status} />
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/items/${item.id}`}
            className="line-clamp-1 text-base font-semibold text-slate-900 hover:text-indigo-600"
          >
            {item.title}
          </Link>
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {item.description}
        </p>

        <dl className="mt-4 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Location</dt>
            <dd className="truncate">{item.location}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Color</dt>
            <dd className="truncate">
              {item.color} · {item.category}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1 text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <dt className="sr-only">Date</dt>
              <dd>{formatDate(item.date)}</dd>
            </span>
            {item.reportedBy?.name && (
              <span className="inline-flex items-center gap-1 truncate">
                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{item.reportedBy.name}</span>
              </span>
            )}
          </div>
        </dl>

        <div className="mt-4 border-t border-slate-100 pt-3">
          {footerSlot || (
            <Link
              to={`/items/${item.id}`}
              className="inline-flex w-full items-center justify-center rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700"
            >
              View Details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
