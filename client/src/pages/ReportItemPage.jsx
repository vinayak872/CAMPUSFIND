import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Send } from 'lucide-react';
import AlertBanner from '../components/AlertBanner';
import LoadingSpinner from '../components/LoadingSpinner';
import useAuth from '../hooks/useAuth';
import { createItem, fetchItemById, updateItem } from '../services/itemService';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from '../utils/constants';
import { getTodayInputMax, toDateInputValue } from '../utils/formatters';

export default function ReportItemPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialType =
    searchParams.get('type') === 'found' ? 'found' : 'lost';

  const titleId = useId();
  const categoryId = useId();
  const colorId = useId();
  const locationId = useId();
  const dateId = useId();
  const imageId = useId();
  const descId = useId();

  const [form, setForm] = useState({
    type: initialType,
    title: '',
    category: ITEM_CATEGORIES[0],
    color: '',
    location: CAMPUS_LOCATIONS[0],
    date: getTodayInputMax(),
    imageUrl: '',
    description: '',
  });
  const [loadingExisting, setLoadingExisting] = useState(isEditMode);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isEditMode) {
      return undefined;
    }

    const controller = new AbortController();

    fetchItemById(id, controller.signal)
      .then((data) => {
        const item = data.item;
        if (String(item.reportedBy?.id) !== String(user?.id)) {
          setLoadError('You are not authorized to edit this item report.');
          setLoadingExisting(false);
          return;
        }
        setForm({
          type: item.type || 'lost',
          title: item.title || '',
          category: item.category || ITEM_CATEGORIES[0],
          color: item.color || '',
          location: item.location || CAMPUS_LOCATIONS[0],
          date: toDateInputValue(item.date) || getTodayInputMax(),
          imageUrl: item.imageUrl || '',
          description: item.description || '',
        });
        setLoadingExisting(false);
      })
      .catch((err) => {
        if (err.name === 'CanceledError') return;
        setLoadError(err.message || 'Could not load item for editing.');
        setLoadingExisting(false);
      });

    return () => controller.abort();
  }, [id, isEditMode, user?.id]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  }

  function validate() {
    const errors = {};
    if (form.title.trim().length < 3 || form.title.trim().length > 120) {
      errors.title = 'Title must be between 3 and 120 characters.';
    }
    if (form.color.trim().length < 2 || form.color.trim().length > 50) {
      errors.color = 'Color must be between 2 and 50 characters.';
    }
    if (!form.date) {
      errors.date = 'Please select the date lost or found.';
    } else if (form.date > getTodayInputMax()) {
      errors.date = 'Date cannot be in the future.';
    }
    if (form.imageUrl.trim()) {
      try {
        const parsed = new URL(form.imageUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.imageUrl = 'Image URL must start with http:// or https://';
        }
      } catch {
        errors.imageUrl = 'Please enter a valid http:// or https:// URL.';
      }
    }
    if (
      form.description.trim().length < 10 ||
      form.description.trim().length > 1500
    ) {
      errors.description = 'Description must be between 10 and 1500 characters.';
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError('');

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      type: form.type,
      title: form.title.trim(),
      category: form.category,
      color: form.color.trim(),
      location: form.location,
      date: new Date(`${form.date}T12:00:00`).toISOString(),
      imageUrl: form.imageUrl.trim(),
      description: form.description.trim(),
    };

    setSubmitting(true);
    try {
      const data = isEditMode
        ? await updateItem(id, payload)
        : await createItem(payload);
      navigate(`/items/${data.item.id}`, {
        state: {
          toast: isEditMode
            ? 'Item report updated successfully.'
            : 'Item reported successfully.',
        },
      });
    } catch (err) {
      setSubmitError(err.message || 'Unable to save item report.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingExisting) {
    return <LoadingSpinner label="Loading item details..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <AlertBanner variant="error" message={loadError} />
        <Link
          to="/my-reports"
          className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Reports
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          {isEditMode ? 'Edit Item Report' : 'Report a Lost or Found Item'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Provide accurate details to help our matching system connect lost items with finders.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <AlertBanner variant="error" message={submitError} className="mb-5" />

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <fieldset>
            <legend className="mb-2 block text-sm font-medium text-slate-700">
              Report Type <span aria-hidden="true" className="text-rose-600">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <label
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  form.type === 'lost'
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value="lost"
                  checked={form.type === 'lost'}
                  onChange={(e) => handleChange('type', e.target.value)}
                  className="accent-amber-600"
                />
                I Lost Something
              </label>

              <label
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  form.type === 'found'
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value="found"
                  checked={form.type === 'found'}
                  onChange={(e) => handleChange('type', e.target.value)}
                  className="accent-emerald-600"
                />
                I Found Something
              </label>
            </div>
          </fieldset>

          <div>
            <label
              htmlFor={titleId}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Item Title <span aria-hidden="true" className="text-rose-600">*</span>
            </label>
            <input
              id={titleId}
              name="title"
              type="text"
              required
              maxLength={120}
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              aria-invalid={Boolean(fieldErrors.title)}
              placeholder="e.g., Black Casio Scientific Calculator"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={categoryId}
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Category <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <select
                id={categoryId}
                name="category"
                value={form.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                {ITEM_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={colorId}
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Primary Color <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id={colorId}
                name="color"
                type="text"
                required
                maxLength={50}
                value={form.color}
                onChange={(e) => handleChange('color', e.target.value)}
                aria-invalid={Boolean(fieldErrors.color)}
                placeholder="e.g., Black, Silver, Navy Blue"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
              />
              {fieldErrors.color && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.color}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor={locationId}
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Campus Location <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <select
                id={locationId}
                name="location"
                value={form.location}
                onChange={(e) => handleChange('location', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              >
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={dateId}
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Date {form.type === 'found' ? 'Found' : 'Lost'}{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <input
                id={dateId}
                name="date"
                type="date"
                max={getTodayInputMax()}
                required
                value={form.date}
                onChange={(e) => handleChange('date', e.target.value)}
                aria-invalid={Boolean(fieldErrors.date)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
              {fieldErrors.date && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {fieldErrors.date}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor={imageId}
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Image URL <span className="text-xs font-normal text-slate-500">(optional)</span>
            </label>
            <input
              id={imageId}
              name="imageUrl"
              type="url"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={form.imageUrl}
              onChange={(e) => handleChange('imageUrl', e.target.value)}
              aria-invalid={Boolean(fieldErrors.imageUrl)}
              placeholder="https://example.com/item-photo.jpg"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
            />
            {fieldErrors.imageUrl && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.imageUrl}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor={descId}
                className="block text-sm font-medium text-slate-700"
              >
                Public Description{' '}
                <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <span className="text-xs text-slate-400">
                {form.description.length} / 1500
              </span>
            </div>
            <textarea
              id={descId}
              name="description"
              rows={4}
              required
              maxLength={1500}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              aria-invalid={Boolean(fieldErrors.description)}
              placeholder={
                form.type === 'found'
                  ? 'Describe where you found it and general appearance (avoid sharing hidden verification details that only the real owner knows).'
                  : 'Describe brand, distinguishing features, stickers, or where you last saw it.'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none sm:text-sm"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs font-medium text-rose-600">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Link
              to={isEditMode ? `/items/${id}` : '/items'}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isEditMode ? (
                <Save className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting
                ? 'Saving...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Submit Report'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
