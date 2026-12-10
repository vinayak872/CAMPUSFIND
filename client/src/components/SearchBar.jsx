import { useId } from 'react';
import { Search, X } from 'lucide-react';

export default function SearchBar({
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder = 'Search by item name, brand, or description...',
  buttonLabel = 'Search',
  label = 'Search lost and found items',
  className = '',
}) {
  const inputId = useId();

  function handleFormSubmit(event) {
    event.preventDefault();
    if (onSubmit) {
      onSubmit(value);
    }
  }

  return (
    <search className={className}>
      <form
        onSubmit={handleFormSubmit}
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
      >
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="search"
            name="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-10 text-base text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
          />
          {value && onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear search query"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span>{buttonLabel}</span>
        </button>
      </form>
    </search>
  );
}
