export default function SeatLegend() {
  const items = [
    { label: 'Available', boxClass: 'border-emerald-500 bg-emerald-100' },
    { label: 'Selected', boxClass: 'border-blue-700 bg-blue-600' },
    { label: 'Temporarily Held', boxClass: 'border-amber-600 bg-amber-400' },
    { label: 'Booked', boxClass: 'border-rose-700 bg-rose-500' },
    { label: 'Blocked', boxClass: 'border-slate-500 bg-slate-300' },
  ];

  return (
    <div
      className="flex flex-wrap items-center justify-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-700 shadow-xs"
      aria-label="Seat status legend"
    >
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-block h-4 w-4 rounded border ${item.boxClass}`}
          />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
