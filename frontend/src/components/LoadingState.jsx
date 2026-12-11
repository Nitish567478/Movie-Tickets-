export default function LoadingState({ message = 'Loading...' }) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs"
      role="status"
      aria-live="polite"
    >
      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
