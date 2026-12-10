import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-center gap-2 text-slate-700">
          <Compass className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span className="font-semibold">CampusFind</span>
          <span className="text-slate-400">·</span>
          <span>Smart Campus Lost &amp; Found</span>
        </div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-4">
          <Link to="/items" className="hover:text-indigo-600">
            Browse Items
          </Link>
          <Link to="/report" className="hover:text-indigo-600">
            Report Item
          </Link>
          <Link to="/dashboard" className="hover:text-indigo-600">
            Dashboard
          </Link>
        </nav>
      </div>
    </footer>
  );
}
