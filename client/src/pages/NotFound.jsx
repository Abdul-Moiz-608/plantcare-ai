import { Link } from 'react-router-dom';
import { Compass, Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <div className="leaf-pattern flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-forest-700 text-white shadow-soft dark:bg-leaf-500 dark:text-forest-950">
        <Leaf className="h-8 w-8" />
      </span>
      <p className="muted mt-6 text-sm font-bold uppercase tracking-widest">404</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">This row is empty</h1>
      <p className="muted mt-3 max-w-md">The page you are looking for does not exist or may have been moved.</p>
      <Link to={user ? '/dashboard' : '/'} className="btn-primary mt-7 px-6 py-3">
        <Compass className="h-5 w-5" /> {user ? 'Go to dashboard' : 'Go home'}
      </Link>
    </div>
  );
}
