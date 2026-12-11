import { formatCurrency } from '../../utils/formatters.js';

const CATEGORY_ORDER = [
  { key: 'front', label: 'Front' },
  { key: 'middle', label: 'Middle' },
  { key: 'back', label: 'Back' },
  { key: 'corner', label: 'Corner' },
  { key: 'premium', label: 'Premium' },
];

export default function SeatCategoryInfo({ categoryPrices }) {
  if (!categoryPrices) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Seat Categories &amp; Dynamic Pricing
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {CATEGORY_ORDER.map(({ key, label }) => (
          <div
            key={key}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-center"
          >
            <p className="text-xs font-medium text-slate-600">{label}</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {formatCurrency(
                categoryPrices[key] ?? categoryPrices.middle ?? 0
              )}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
