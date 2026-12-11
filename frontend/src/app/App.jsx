import Header from '../components/Header.jsx';
import AppRoutes from './router.jsx';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FC] text-slate-900 antialiased">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <AppRoutes />
      </main>
      <footer className="border-t border-slate-200/80 bg-white py-5 text-center text-xs text-slate-500">
        StagePass &middot; Event Discovery &amp; Ticket Booking System
      </footer>
    </div>
  );
}
