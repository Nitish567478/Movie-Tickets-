export default function QuantitySelector({
  value = 1,
  min = 1,
  max = 10,
  disabled = false,
  onChange,
}) {
  const safeMax = Math.max(min, max);
  const canDecrease = !disabled && value > min;
  const canIncrease = !disabled && value < safeMax;

  const handleDecrease = () => {
    if (!canDecrease) return;
    onChange(Math.max(min, value - 1));
  };

  const handleIncrease = () => {
    if (!canIncrease) return;
    onChange(Math.min(safeMax, value + 1));
  };

  return (
    <div>
      <p className="block text-sm font-semibold text-slate-700">
        Select Number of Tickets
      </p>
      <div className="mt-2 inline-flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white shadow-2xs">
        <button
          type="button"
          aria-label="Decrease ticket quantity"
          disabled={!canDecrease}
          onClick={handleDecrease}
          className="flex h-10 w-11 items-center justify-center border-r border-slate-300 text-lg font-bold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        >
          -
        </button>

        <span
          data-testid="ticket-quantity-value"
          aria-live="polite"
          className="flex h-10 min-w-12 items-center justify-center px-3 text-base font-bold text-slate-900"
        >
          {value}
        </span>

        <button
          type="button"
          aria-label="Increase ticket quantity"
          disabled={!canIncrease}
          onClick={handleIncrease}
          className="flex h-10 w-11 items-center justify-center border-l border-slate-300 text-lg font-bold text-slate-700 transition-colors hover:bg-slate-100 focus:outline-2 focus:outline-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
        >
          +
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Min {min} · Max {safeMax} per booking
      </p>
    </div>
  );
}
