import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, BookOpen, Bug, CheckCircle2, ClipboardList, Gauge,
  History, ScanSearch, Sprout,
} from 'lucide-react';
import client, { asArray, dataOf, errorMessage, fmtDate, pct, resolveImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/common/ui';
import { DiseaseDistributionChart, HealthDonut } from '../components/dashboard/Charts';

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="muted text-sm font-medium">{label}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight">{value}</p>
          {hint && <p className="muted mt-1 text-xs">{hint}</p>}
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [distribution, setDistribution] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [statsRes, recentRes, distRes] = await Promise.all([
        client.get('/dashboard/stats'),
        client.get('/dashboard/recent-detections', { params: { limit: 5 } }),
        client.get('/dashboard/disease-distribution'),
      ]);
      setStats(dataOf(statsRes) || {});
      setRecent(asArray(dataOf(recentRes)));
      setDistribution(asArray(dataOf(distRes)));
    } catch (err) {
      setError(errorMessage(err, 'Could not load your dashboard.'));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState message="Loading your dashboard…" />;
  if (error) return <><PageHeader title="Dashboard" /><ErrorState message={error} onRetry={load} /></>;

  const firstName = (user?.name || '').trim().split(' ')[0];

  return (
    <div>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : 'Dashboard'}
        subtitle="Your crop health at a glance — every number below comes from your own scans."
        action={<Link to="/detect" className="btn-primary"><ScanSearch className="h-5 w-5" /> Scan a leaf</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ScanSearch} label="Total detections" value={stats.totalDetections ?? 0} hint="Leaf scans you have run" tone="bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200" />
        <StatCard icon={CheckCircle2} label="Healthy plants" value={stats.healthyPlants ?? 0} hint="Scans classified as healthy" tone="bg-leaf-500/15 text-leaf-600 dark:text-leaf-400" />
        <StatCard icon={Bug} label="Diseased plants" value={stats.diseasedPlants ?? 0} hint="Scans with a disease detected" tone="bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-300" />
        <StatCard icon={AlertTriangle} label="Uncertain scans" value={stats.uncertainDetections ?? 0} hint="Low confidence — worth a retake" tone="bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300" />
        <StatCard icon={Gauge} label="Average confidence" value={stats.averageConfidence != null ? pct(stats.averageConfidence) : '—'} hint="Across your detections" tone="bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-300" />
        <StatCard icon={ClipboardList} label="Reports submitted" value={stats.totalReports ?? 0} hint="Problems you have reported" tone="bg-violet-50 text-violet-600 dark:bg-violet-950 dark:text-violet-300" />
        <StatCard icon={Sprout} label="Crops in catalogue" value={stats.totalCrops ?? 0} hint="Supported crop types" tone="bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200" />
        <StatCard icon={BookOpen} label="Diseases in library" value={stats.totalDiseases ?? 0} hint="Known disease & healthy classes" tone="bg-forest-50 text-forest-700 dark:bg-forest-900 dark:text-forest-200" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <HealthDonut stats={stats} />
        <DiseaseDistributionChart distribution={distribution} />
      </div>

      <section className="card mt-6 p-6" aria-label="Recent detections">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-semibold">Recent detections</h2>
          <Link to="/history" className="text-sm font-semibold text-forest-700 hover:underline dark:text-leaf-400">View all history</Link>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={History}
            title="No scans yet"
            message="Upload your first leaf photo and your recent detections will show up here."
            action={<Link to="/detect" className="btn-primary mt-2"><ScanSearch className="h-4 w-4" /> Scan a leaf</Link>}
          />
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {recent.map((detection) => (
              <li key={detection.id}>
                <Link to={`/results/${detection.id}`} className="flex items-center gap-4 py-3 transition hover:opacity-80">
                  {detection.imageUrl ? (
                    <img src={resolveImageUrl(detection.imageUrl)} crossOrigin="use-credentials" alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover surface-muted" loading="lazy" />
                  ) : (
                    <span className="surface-muted flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"><Sprout className="h-6 w-6 text-forest-600 dark:text-leaf-400" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {detection.crop?.name ? `${detection.crop.name} — ` : ''}
                      {detection.disease?.name || 'Unidentified'}
                    </p>
                    <p className="muted text-sm">{fmtDate(detection.createdAt)} · Confidence {pct(detection.confidence)}</p>
                  </div>
                  <Badge value={detection.status === 'uncertain' ? 'uncertain' : detection.isHealthy ? 'healthy' : 'diseased'}>
                    {detection.status === 'uncertain' ? 'Uncertain' : detection.isHealthy ? 'Healthy' : 'Diseased'}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
