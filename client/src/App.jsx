import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout, PublicLayout } from './components/layout/Layout';
import { LoadingState } from './components/common/ui';
import Landing from './pages/Landing';
import { Login, Register } from './pages/Auth';
import NotFound from './pages/NotFound';

// Authenticated pages are code-split so the public landing bundle stays lean
// (charts, PDF generation and the admin panel load on demand).
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Detect = lazy(() => import('./pages/Detect'));
const ResultDetail = lazy(() => import('./pages/ResultDetail'));
const DiseaseList = lazy(() => import('./pages/Diseases').then((m) => ({ default: m.DiseaseList })));
const DiseaseDetail = lazy(() => import('./pages/Diseases').then((m) => ({ default: m.DiseaseDetail })));
const History = lazy(() => import('./pages/History'));
const ReportForm = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportForm })));
const ReportList = lazy(() => import('./pages/Reports').then((m) => ({ default: m.ReportList })));
const Chat = lazy(() => import('./pages/Chat'));
const Profile = lazy(() => import('./pages/Profile'));
const Admin = lazy(() => import('./pages/Admin'));

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingState message="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<LoadingState />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route element={<Protected><AppLayout /></Protected>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/detect" element={<Detect />} />
          <Route path="/results/:id" element={<ResultDetail />} />
          <Route path="/diseases" element={<DiseaseList />} />
          <Route path="/diseases/:id" element={<DiseaseDetail />} />
          <Route path="/history" element={<History />} />
          <Route path="/report" element={<ReportForm />} />
          <Route path="/reports" element={<ReportList />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
