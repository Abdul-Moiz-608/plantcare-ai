import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight, BookOpen, Camera, ClipboardList, Leaf, MessageCircle,
  ScanSearch, ShieldCheck, Sprout,
} from 'lucide-react';
import client, { asArray, dataOf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { EmptyState, Spinner } from '../components/common/ui';

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.55, ease: 'easeOut' },
};

const steps = [
  { icon: Camera, title: 'Photograph a leaf', text: 'Take a clear, close-up photo of the affected leaf in daylight, filling most of the frame.' },
  { icon: ScanSearch, title: 'AI analyses it', text: 'The model compares your photo against known crop disease classes and returns its best matches with confidence scores.' },
  { icon: BookOpen, title: 'Review guidance', text: 'See symptoms, causes and recorded treatments from the disease library — plus a clear warning when confidence is low.' },
  { icon: ClipboardList, title: 'Track & follow up', text: 'Every scan is saved to your history. Export reports, give feedback, or ask the crop assistant follow-up questions.' },
];

const features = [
  { icon: ScanSearch, title: 'Leaf disease detection', text: 'Upload a photo and get the crop, likely disease, confidence and top alternative matches.' },
  { icon: BookOpen, title: 'Disease library', text: 'Searchable catalogue of diseases with symptoms, causes, severity and treatment records.' },
  { icon: MessageCircle, title: 'Crop assistant', text: 'Ask questions and get answers grounded in the disease database first, clearly labelled by source.' },
  { icon: ClipboardList, title: 'Reports & history', text: 'Report problems the model cannot identify, and keep a full, exportable history of your scans.' },
  { icon: Sprout, title: 'Field-friendly', text: 'Responsive design that works on a phone in the field, with light and dark themes.' },
  { icon: ShieldCheck, title: 'Honest results', text: 'Low-confidence scans are flagged as uncertain instead of being presented as confirmed diagnoses.' },
];

export default function Landing() {
  const { user } = useAuth();
  const [crops, setCrops] = useState(null);
  const [cropsError, setCropsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    client.get('/crops', { params: { page: 1, limit: 50, sort: 'name', order: 'asc' } })
      .then((res) => { if (!cancelled) setCrops(asArray(dataOf(res))); })
      .catch(() => { if (!cancelled) { setCrops([]); setCropsError(true); } });
    return () => { cancelled = true; };
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="leaf-pattern overflow-hidden">
        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <span className="inline-flex items-center gap-2 rounded-full bg-forest-100 px-3.5 py-1.5 text-xs font-semibold text-forest-800 dark:bg-forest-900 dark:text-forest-100">
              <Sprout className="h-3.5 w-3.5" /> Crop health, from a single photo
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Spot crop disease early, <span className="text-forest-600 dark:text-leaf-400">before it spreads.</span>
            </h1>
            <p className="muted mt-5 max-w-xl text-lg">
              PlantCare AI identifies likely plant diseases from a leaf photo, explains the symptoms
              and recorded treatments, and keeps a history of every scan on your farm.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/detect' : '/register'} className="btn-primary px-6 py-3 text-base">
                {user ? 'Scan a leaf' : 'Create free account'} <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to={user ? '/dashboard' : '/login'} className="btn-secondary px-6 py-3 text-base">
                {user ? 'Open dashboard' : 'Log in'}
              </Link>
            </div>
            <p className="muted mt-4 text-sm">Results include a confidence score — uncertain scans are clearly flagged, never dressed up as certainties.</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.15 }}
            className="relative mx-auto w-full max-w-md"
            aria-hidden
          >
            <div className="card overflow-hidden p-0 shadow-lift">
              <div className="relative flex aspect-[4/3] items-center justify-center bg-gradient-to-br from-forest-800 via-forest-700 to-leaf-600">
                <Leaf className="h-40 w-40 text-white/90" strokeWidth={1} />
                <div className="absolute inset-6 rounded-3xl border-2 border-dashed border-white/50" />
                <span className="absolute left-4 top-4 rounded-full bg-black/35 px-3 py-1 text-xs font-semibold text-white">Leaf scan</span>
              </div>
              <div className="space-y-3 p-6">
                <div className="surface-muted h-3 w-2/3 rounded-full" />
                <div className="surface-muted h-3 w-1/2 rounded-full" />
                <div className="flex gap-2 pt-1">
                  <span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-700 dark:bg-forest-900 dark:text-forest-200">Crop</span>
                  <span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-700 dark:bg-forest-900 dark:text-forest-200">Disease</span>
                  <span className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-700 dark:bg-forest-900 dark:text-forest-200">Confidence</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
        <motion.div {...fadeUp}>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
          <p className="muted mt-2 max-w-2xl">From photo to practical next steps in four stages.</p>
        </motion.div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <motion.article key={step.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: i * 0.08 }} className="card p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700 text-white dark:bg-leaf-500 dark:text-forest-950">
                <step.icon className="h-6 w-6" />
              </span>
              <p className="muted mt-4 text-xs font-bold uppercase tracking-widest">Step {i + 1}</p>
              <h3 className="mt-1 font-semibold">{step.title}</h3>
              <p className="muted mt-2 text-sm leading-relaxed">{step.text}</p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Supported crops (from API) */}
      <section id="crops" className="surface-muted">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
          <motion.div {...fadeUp}>
            <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Supported crops</h2>
            <p className="muted mt-2 max-w-2xl">The crops currently in the PlantCare AI catalogue, loaded live from the server.</p>
          </motion.div>
          <div className="mt-10">
            {crops === null ? (
              <div className="flex items-center gap-3 py-10" role="status">
                <Spinner className="h-6 w-6 text-forest-600 dark:text-leaf-400" />
                <span className="muted text-sm">Loading crop catalogue…</span>
              </div>
            ) : crops.length === 0 ? (
              <EmptyState
                icon={Sprout}
                title="Crop catalogue unavailable"
                message={cropsError
                  ? 'We could not reach the API to load the crop catalogue. Once the server and database are configured and seeded, supported crops will appear here.'
                  : 'No crops have been added to the catalogue yet. Once the database is seeded, supported crops will appear here.'}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {crops.map((crop) => (
                  <motion.article key={crop.id} {...fadeUp} className="card p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold">{crop.name}</h3>
                      {crop.diseaseCount != null && (
                        <span className="rounded-full bg-forest-50 px-2.5 py-0.5 text-xs font-semibold text-forest-700 dark:bg-forest-900 dark:text-forest-200">
                          {crop.diseaseCount} {crop.diseaseCount === 1 ? 'class' : 'classes'}
                        </span>
                      )}
                    </div>
                    {crop.scientificName && <p className="muted mt-0.5 text-sm italic">{crop.scientificName}</p>}
                    {crop.description && <p className="muted mt-2 line-clamp-3 text-sm">{crop.description}</p>}
                  </motion.article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
        <motion.div {...fadeUp}>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Everything in one place</h2>
        </motion.div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, i) => (
            <motion.article key={feature.title} {...fadeUp} transition={{ ...fadeUp.transition, delay: (i % 3) * 0.08 }} className="card p-6">
              <feature.icon className="h-7 w-7 text-forest-600 dark:text-leaf-400" />
              <h3 className="mt-3 font-semibold">{feature.title}</h3>
              <p className="muted mt-2 text-sm leading-relaxed">{feature.text}</p>
            </motion.article>
          ))}
        </div>

        <motion.div {...fadeUp} className="mt-14 overflow-hidden rounded-4xl bg-forest-900 px-6 py-12 text-center text-white shadow-lift sm:px-12">
          <Leaf className="mx-auto h-10 w-10 text-leaf-400" />
          <h2 className="mt-4 font-display text-3xl font-semibold">Ready to check your crops?</h2>
          <p className="mx-auto mt-2 max-w-xl text-forest-100/80">
            Create an account, upload a leaf photo, and get a result with symptoms, treatments and honest confidence scores.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to={user ? '/detect' : '/register'} className="inline-flex items-center gap-2 rounded-xl bg-leaf-500 px-6 py-3 font-semibold text-forest-950 transition hover:bg-leaf-400">
              {user ? 'Scan a leaf now' : 'Get started'} <ArrowRight className="h-5 w-5" />
            </Link>
            {!user && (
              <Link to="/login" className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
                Log in
              </Link>
            )}
          </div>
        </motion.div>
      </section>
    </div>
  );
}
