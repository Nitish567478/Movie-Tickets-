import { useLocation } from 'react-router-dom';
import Header from '../components/Header.jsx';
import AppRoutes from './router.jsx';

const FULL_BLEED_PATHS = new Set(['/', '/login', '/register']);

export default function App() {
  const { pathname } = useLocation();
  const isFullBleed = FULL_BLEED_PATHS.has(pathname);
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-slate-900 antialiased">
      {!isAdminRoute && <Header />}
      <main
        className={
          isAdminRoute || isFullBleed
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6'
        }
      >
        <AppRoutes />
      </main>
      {!isAdminRoute && (
        <footer className="border-t border-slate-200/80 bg-white py-5 text-center text-xs text-slate-500">
          StagePass &middot; Event Discovery &amp; Ticket Booking System
        </footer>
      )}
    </div>
  );
}
