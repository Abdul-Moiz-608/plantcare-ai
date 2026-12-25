import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen, ClipboardList, History, LayoutDashboard, Leaf, LogOut, Menu,
  MessageCircle, Moon, ScanSearch, ShieldCheck, Sprout, Sun, UserRound, X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { HealthIndicator } from '../common/ui';

export function Logo({ dark = false }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="PlantCare AI home">
      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-leaf-400 to-forest-700 text-white shadow-soft">
        <Leaf className="h-5 w-5" />
      </span>
      <span className={`font-display text-xl font-semibold tracking-tight ${dark ? 'text-white' : ''}`}>
        PlantCare <span className="text-leaf-500">AI</span>
      </span>
    </Link>
  );
}

export function ThemeToggle({ dark = false }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
        dark ? 'border-white/15 text-forest-100 hover:bg-white/10' : 'border-token hover:opacity-80'
      }`}
    >
      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

/** Public shell for landing + auth pages. */
export function PublicLayout() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-token sticky top-0 z-40 border-b backdrop-blur" style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            <a href="/#how-it-works" className="muted hover:opacity-80">How it works</a>
            <a href="/#crops" className="muted hover:opacity-80">Supported crops</a>
            <a href="/#features" className="muted hover:opacity-80">Features</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Link to="/dashboard" className="btn-primary">Open dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary hidden sm:inline-flex">Log in</Link>
                <Link to="/register" className="btn-primary">Get started</Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-token border-t">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <Logo />
          <HealthIndicator />
          <p className="muted max-w-md text-xs">
            AI results are decision support, not a substitute for advice from a local agricultural
            extension officer. Always follow product labels for any treatment.
          </p>
        </div>
      </footer>
    </div>
  );
}

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/detect', label: 'Detect disease', icon: ScanSearch },
  { to: '/history', label: 'History', icon: History },
  { to: '/diseases', label: 'Disease library', icon: BookOpen },
  { to: '/chat', label: 'Crop assistant', icon: MessageCircle },
  { to: '/report', label: 'Report a problem', icon: Sprout },
  { to: '/reports', label: 'My reports', icon: ClipboardList },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = user?.role === 'admin'
    ? [...navItems, { to: '/admin', label: 'Admin', icon: ShieldCheck }]
    : navItems;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-forest-950 text-forest-50">
      <div className="flex items-center justify-between px-5 pb-2 pt-6">
        <Logo dark />
        {onNavigate && (
          <button type="button" onClick={onNavigate} className="rounded-lg p-1 text-forest-100 lg:hidden" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-leaf-500/20 text-white shadow-inner' : 'text-forest-100/75 hover:bg-white/5 hover:text-white'
              }`}
          >
            <Icon className="h-5 w-5 shrink-0" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-4 border-t border-white/10 px-5 py-5">
        <HealthIndicator dark />
        {user && (
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-leaf-500/25 font-semibold text-leaf-400">
              {(user.name || user.email || '?').trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-xs text-forest-100/60">{user.email}</p>
            </div>
            <button type="button" onClick={handleLogout} className="rounded-lg p-2 text-forest-100/70 transition hover:bg-white/10 hover:text-white" aria-label="Log out" title="Log out">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Authenticated app shell: dark forest-green sidebar + content. */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 lg:block">
        <SidebarContent />
      </aside>
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 shadow-lift">
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="border-token sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b px-4 backdrop-blur sm:px-6 lg:justify-end" style={{ background: 'color-mix(in srgb, var(--bg) 88%, transparent)' }}>
          <button type="button" className="btn-secondary px-3 py-2 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3">
            <HealthIndicator compact />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
