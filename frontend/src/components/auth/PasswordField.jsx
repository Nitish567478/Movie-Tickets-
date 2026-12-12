import { useState } from 'react';

export default function PasswordField({
  id,
  label = 'Password',
  value,
  onChange,
  autoComplete,
  minLength,
  helpText,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-200"
      >
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange}
          required
          minLength={minLength}
          className="w-full rounded-xl border border-white/15 bg-slate-950/35 px-4 py-3 pr-12 text-sm text-white outline-none transition duration-200 placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-500/20"
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-xl text-slate-300 transition-colors hover:text-white focus:outline-2 focus:outline-inset focus:outline-violet-400"
        >
          {visible ? (
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.7 10.7 0 0112 5c5.2 0 8.7 4.3 9.5 6-.3.8-1.3 2.2-2.8 3.5M6.2 6.3C4.1 7.6 2.9 9.6 2.5 11c.8 1.7 4.3 6 9.5 6 1 0 1.9-.2 2.7-.5"
              />
            </svg>
          ) : (
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"
              />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          )}
        </button>
      </div>
      {helpText && (
        <p className="mt-2 text-xs text-slate-400">{helpText}</p>
      )}
    </div>
  );
}
