import Header from '../components/Header.jsx';
import AppRoutes from './router.jsx';

export default function App() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <AppRoutes />
      </main>
      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        StagePass Event Ticket Booking System
      </footer>
    </div>
  );
}
