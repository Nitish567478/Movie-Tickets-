import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const AUTH_HERO_ROUTES = new Set(['/login', '/register']);

export default function Header() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const isHomepage = pathname === '/';
  const overDarkHero = AUTH_HERO_ROUTES.has(pathname) && !scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) => {
    if (overDarkHero) {
      return `relative px-3 py-1.5 text-sm font-medium transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-violet-400 ${
        isActive
          ? 'text-white after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:bg-violet-400'
          : 'text-slate-200 hover:text-white'
      }`;
    }

    if (isHomepage) {
      return `relative px-3 py-1.5 text-sm font-medium transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-[#F06449] ${
        isActive
          ? 'font-semibold text-[#151C26] after:absolute after:inset-x-3 after:-bottom-0.5 after:h-px after:bg-[#F06449]'
          : 'text-[#737983] hover:text-[#151C26]'
      }`;
    }

    return `relative px-3 py-1.5 text-sm font-medium transition-colors focus:outline-2 focus:outline-offset-2 focus:outline-violet-600 ${
      isActive
        ? 'text-violet-700 font-semibold after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:bg-violet-700'
        : 'text-slate-700 hover:text-violet-700'
    }`;
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-all duration-200 ${
        overDarkHero
          ? 'border-white/10 bg-slate-950/75 text-white backdrop-blur-md'
          : isHomepage
            ? 'border-[#E4E3DE] bg-[#F5F2EA]/95 text-[#151C26] backdrop-blur-md'
          : 'border-slate-200/80 bg-white/95 text-slate-900 shadow-xs backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-14 w-[94%] max-w-[1440px] items-center justify-between">
        <Link
          to="/"
          className={`flex items-center gap-2.5 text-base font-bold tracking-tight transition-opacity hover:opacity-90 focus:outline-2 focus:outline-offset-2 ${
            overDarkHero
              ? 'text-white focus:outline-violet-400'
              : isHomepage
                ? 'text-[#151C26] focus:outline-[#F06449]'
              : 'text-slate-950 focus:outline-violet-600'
          }`}
        >
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-extrabold tracking-tight text-white ${
              isHomepage ? 'bg-[#F06449]' : 'bg-violet-600'
            }`}
          >
            SP
          </span>
          <span className="tracking-tight">StagePass</span>
        </Link>

        <button
          type="button"
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors md:hidden ${
            overDarkHero
              ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              : isHomepage
                ? 'border-[#D4D0C8] bg-white/60 text-[#252C35] hover:border-[#F06449] hover:text-[#A53E2B]'
              : 'border-slate-200 bg-white text-slate-700 hover:border-violet-200 hover:text-violet-700'
          }`}
          aria-expanded={menuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          <NavLink to="/" end className={navLinkClass}>
            Events
          </NavLink>
          {isAuthenticated && !isAdmin && (
            <NavLink to="/bookings" className={navLinkClass}>
              My Bookings
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Dashboard
            </NavLink>
          )}
          <div
            className={`ml-3 flex items-center gap-2.5 border-l pl-4 ${
              overDarkHero
                ? 'border-white/15'
                : isHomepage
                  ? 'border-[#E4E3DE]'
                  : 'border-slate-200'
            }`}
          >
            {isAuthenticated ? (
              <>
                <span
                  className={`text-xs font-medium ${
                    overDarkHero ? 'text-slate-200' : 'text-slate-600'
                  }`}
                >
                  {user.name}
                  {isAdmin && (
                    <span
                      className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isHomepage
                          ? 'bg-[#A7B7A0]/30 text-[#52634D]'
                          : 'bg-violet-600/20 text-violet-300'
                      }`}
                    >
                      Admin
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    overDarkHero
                      ? 'border-white/20 text-white hover:bg-white/10'
                      : isHomepage
                        ? 'border-[#D4D0C8] text-[#252C35] hover:bg-white/70'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLinkClass}>
                  Log in
                </NavLink>
                <Link
                  to="/register"
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold text-white transition-colors focus:outline-2 focus:outline-offset-2 ${
                    isHomepage
                      ? 'bg-[#F06449] hover:bg-[#D95139] focus:outline-[#F06449]'
                      : 'bg-violet-600 hover:bg-violet-500 focus:outline-violet-500'
                  }`}
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className={`border-t px-4 py-3 shadow-md md:hidden ${
            isHomepage
              ? 'border-[#E4E3DE] bg-[#F5F2EA] text-[#151C26]'
              : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          <div className="flex flex-col gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-medium ${
                  isActive
                    ? isHomepage
                      ? 'text-[#A53E2B]'
                      : 'bg-violet-50 text-violet-700'
                    : 'text-slate-700'
                }`
              }
              onClick={() => setMenuOpen(false)}
            >
              Events
            </NavLink>
            {isAuthenticated && !isAdmin && (
              <NavLink
                to="/bookings"
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-700"
                onClick={() => setMenuOpen(false)}
              >
                My Bookings
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                to="/admin"
                className="rounded-md px-3 py-2 text-sm font-medium text-slate-700"
                onClick={() => setMenuOpen(false)}
              >
                Admin Dashboard
              </NavLink>
            )}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-md border border-slate-200 px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Log out ({user.name})
              </button>
            ) : (
              <div className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-2">
                <NavLink
                  to="/login"
                  className="rounded-md px-3 py-2 text-sm font-medium text-slate-700"
                  onClick={() => setMenuOpen(false)}
                >
                  Log in
                </NavLink>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className={`flex-1 rounded-md px-3.5 py-2 text-center text-sm font-semibold text-white ${
                    isHomepage
                      ? 'bg-[#F06449] hover:bg-[#D95139]'
                      : 'bg-violet-700 hover:bg-violet-800'
                  }`}
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
