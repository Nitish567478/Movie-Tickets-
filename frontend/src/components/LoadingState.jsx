export default function LoadingState({
  message = 'Loading...',
  variant = 'spinner',
  cards = 6,
}) {
  if (variant === 'cards') {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <span className="sr-only">{message}</span>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }).map((_, index) => (
            <div
              key={index}
              className="animate-pulse overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div className="aspect-[16/10] w-full bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 rounded-md bg-slate-200" />
                <div className="h-4 w-1/2 rounded-md bg-slate-100" />
                <div className="h-4 w-2/3 rounded-md bg-slate-100" />
                <div className="h-2 w-full rounded-full bg-slate-100" />
                <div className="flex items-center justify-between pt-2">
                  <div className="h-6 w-20 rounded-md bg-slate-200" />
                  <div className="h-9 w-28 rounded-xl bg-[#F06449]/15" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs"
      role="status"
      aria-live="polite"
    >
      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-violet-200 border-t-violet-700" />
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
