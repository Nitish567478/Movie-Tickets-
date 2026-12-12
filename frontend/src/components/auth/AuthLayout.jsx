import { Link } from 'react-router-dom';

export default function AuthLayout({ children }) {
  return (
    <section className="auth-scene">
      <div
        aria-hidden="true"
        className="auth-scene__photo animate-slow-zoom"
      />
      <div aria-hidden="true" className="auth-scene__shade" />

      <div className="auth-scene__layout">
        <div className="auth-scene__story animate-fade-up">
          <Link
            to="/"
            className="inline-flex items-center gap-3 text-white transition-opacity hover:opacity-85 focus:outline-2 focus:outline-offset-4 focus:outline-violet-300"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-sm font-extrabold tracking-tight shadow-lg shadow-violet-950/40">
              SP
            </span>
            <span className="text-xl font-bold tracking-tight">StagePass</span>
          </Link>

          <p className="mt-10 text-xs font-bold uppercase tracking-[0.24em] text-violet-200 sm:mt-14">
            Your next night out
          </p>
          <h2 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Be there for
            <br />
            <span className="text-violet-300">the moments</span>
            <br />
            that move you.
          </h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-200 sm:text-base">
            Discover live experiences, find your people, and make every ticket
            count.
          </p>
        </div>

        <div className="auth-scene__panel animate-fade-up-delay">{children}</div>
      </div>
    </section>
  );
}
