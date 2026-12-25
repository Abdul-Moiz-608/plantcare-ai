import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Search, ShieldAlert, Sprout } from 'lucide-react';
import client, { asArray, dataOf, errorMessage, metaOf } from '../api/client';
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from '../components/common/ui';

export function DiseaseList() {
  const [diseases, setDiseases] = useState([]);
  const [crops, setCrops] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [cropId, setCropId] = useState('');
  const [severity, setSeverity] = useState('');
  const [isHealthy, setIsHealthy] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    client.get('/crops', { params: { page: 1, limit: 100, sort: 'name', order: 'asc' } })
      .then((res) => setCrops(asArray(dataOf(res))))
      .catch(() => setCrops([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = { page, limit: 12, sort: 'name', order: 'asc' };
      if (search.trim()) params.search = search.trim();
      if (cropId) params.cropId = cropId;
      if (severity) params.severity = severity;
      if (isHealthy !== '') params.isHealthy = isHealthy;
      const res = await client.get('/diseases', { params });
      setDiseases(asArray(dataOf(res)));
      setMeta(metaOf(res));
    } catch (err) {
      setError(errorMessage(err, 'Could not load the disease library.'));
    } finally { setLoading(false); }
  }, [page, search, cropId, severity, isHealthy]);

  useEffect(() => {
    const id = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  const resetPage = (setter) => (value) => { setter(value); setPage(1); };

  return (
    <div>
      <PageHeader title="Disease library" subtitle="Browse the crops and conditions PlantCare AI can recognise, with symptoms and recorded treatments." />

      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input className="input pl-9" placeholder="Search diseases…" value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} aria-label="Search diseases" />
        </div>
        <select className="input" value={cropId} onChange={(e) => resetPage(setCropId)(e.target.value)} aria-label="Filter by crop">
          <option value="">All crops</option>
          {crops.map((crop) => <option key={crop.id} value={crop.id}>{crop.name}</option>)}
        </select>
        <select className="input" value={severity} onChange={(e) => resetPage(setSeverity)(e.target.value)} aria-label="Filter by severity">
          <option value="">All severities</option>
          <option value="low">Low</option>
          <option value="moderate">Moderate</option>
          <option value="high">High</option>
          <option value="none">None (healthy)</option>
        </select>
        <select className="input" value={isHealthy} onChange={(e) => resetPage(setIsHealthy)(e.target.value)} aria-label="Filter healthy or diseased">
          <option value="">Healthy &amp; diseased</option>
          <option value="false">Diseases only</option>
          <option value="true">Healthy classes only</option>
        </select>
      </div>

      {loading ? <LoadingState message="Loading disease library…" />
        : error ? <ErrorState message={error} onRetry={load} />
        : diseases.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No diseases match"
            message="Try a different search or filter — or the library may not have been seeded yet. An administrator can seed the database from the server setup."
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {diseases.map((disease) => (
                <Link key={disease.id} to={`/diseases/${disease.id}`} className="card block p-5 transition hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="muted flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide">
                        <Sprout className="h-3.5 w-3.5" /> {disease.crop?.name || 'Unknown crop'}
                      </p>
                      <h2 className="mt-1 font-semibold leading-snug">{disease.name}</h2>
                      {disease.scientificName && <p className="muted text-sm italic">{disease.scientificName}</p>}
                    </div>
                    <Badge value={disease.isHealthy ? 'healthy' : disease.severity}>
                      {disease.isHealthy ? 'Healthy' : disease.severity}
                    </Badge>
                  </div>
                  {disease.description && <p className="muted mt-3 line-clamp-3 text-sm">{disease.description}</p>}
                </Link>
              ))}
            </div>
            <Pagination meta={meta} page={page} onPage={setPage} />
          </>
        )}
    </div>
  );
}

export function DiseaseDetail() {
  const { id } = useParams();
  const [disease, setDisease] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await client.get(`/diseases/${id}`);
      setDisease(dataOf(res));
    } catch (err) {
      setError(errorMessage(err, 'Could not load this disease.'));
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState message="Loading disease details…" />;
  if (error || !disease) {
    return <><PageHeader title="Disease" /><ErrorState message={error || 'Disease not found.'} onRetry={load} /></>;
  }

  return (
    <div>
      <Link to="/diseases" className="muted mb-4 inline-flex items-center gap-1.5 text-sm font-medium hover:opacity-80">
        <ArrowLeft className="h-4 w-4" /> Back to disease library
      </Link>
      <PageHeader
        title={disease.name}
        subtitle={[disease.crop?.name, disease.scientificName].filter(Boolean).join(' · ')}
        action={<Badge value={disease.isHealthy ? 'healthy' : disease.severity}>{disease.isHealthy ? 'Healthy class' : `${disease.severity} severity`}</Badge>}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-semibold">Description</h2>
          <p className="muted mt-3 text-sm leading-relaxed">{disease.description || 'No description recorded yet.'}</p>
          <h2 className="mt-6 font-semibold">Causes</h2>
          <p className="muted mt-3 text-sm leading-relaxed">{disease.causes || 'No cause information recorded yet.'}</p>
        </section>
        <section className="card p-6">
          <h2 className="font-semibold">Symptoms</h2>
          {disease.symptoms?.length ? (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
              {disease.symptoms.map((s) => (
                <li key={s.id ?? s.symptom}><span className="font-medium">{s.symptom}</span>{s.description ? <span className="muted"> — {s.description}</span> : null}</li>
              ))}
            </ul>
          ) : <p className="muted mt-3 text-sm">No symptoms recorded yet.</p>}
        </section>
        <section className="card p-6 lg:col-span-2">
          <h2 className="font-semibold">Treatments &amp; prevention</h2>
          {disease.treatments?.length ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {disease.treatments.map((t) => (
                <article key={t.id ?? `${t.treatmentType}-${t.description}`} className="surface-muted rounded-2xl p-4 text-sm">
                  <Badge value="completed">{t.treatmentType || 'General'}</Badge>
                  {t.description && <p className="mt-2">{t.description}</p>}
                  {t.applicationInstructions && <p className="muted mt-1.5"><span className="font-medium" style={{ color: 'var(--text)' }}>Application:</span> {t.applicationInstructions}</p>}
                  {t.safetyWarnings && (
                    <p className="mt-1.5 flex gap-1.5 text-amber-800 dark:text-amber-200">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> <span><span className="font-medium">Safety:</span> {t.safetyWarnings}</span>
                    </p>
                  )}
                  {t.sourceUrl && <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block font-medium text-forest-700 hover:underline dark:text-leaf-400">Source</a>}
                </article>
              ))}
            </div>
          ) : <p className="muted mt-3 text-sm">No treatments recorded yet. For chemical treatments always follow the product label and local extension advice.</p>}
        </section>
      </div>
    </div>
  );
}
