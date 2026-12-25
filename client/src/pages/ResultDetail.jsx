import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowLeft, CheckCircle2, Download, HelpCircle, Leaf,
  MessageCircle, ShieldAlert, Star,
} from 'lucide-react';
import client, { dataOf, errorMessage, fmtDate, pct, resolveImageUrl } from '../api/client';
import { Badge, ConfidenceBar, ErrorState, LoadingState, PageHeader, Spinner } from '../components/common/ui';

function Section({ title, children }) {
  return (
    <section className="card p-6">
      <h2 className="font-semibold">{title}</h2>
      <div className="mt-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

function EmptyNote({ children }) {
  return <p className="muted">{children}</p>;
}

async function downloadPdf(detection) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const disease = detection.disease || {};
  let y = 18;
  const line = (text, size = 11, bold = false, gap = 7) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const wrapped = doc.splitTextToSize(String(text ?? ''), 180);
    if (y + wrapped.length * gap > 282) { doc.addPage(); y = 18; }
    doc.text(wrapped, 15, y);
    y += wrapped.length * gap;
  };

  doc.setFillColor(18, 53, 36);
  doc.rect(0, 0, 210, 12, 'F');
  line('PlantCare AI — Detection Report', 17, true, 9);
  line(`Generated ${new Date().toLocaleString()}`, 10);
  y += 2;

  // Embed the leaf photo when it can be fetched with the session cookie.
  try {
    if (detection.imageUrl) {
      const res = await client.get(detection.imageUrl.replace(/^\/api/, ''), { responseType: 'blob' });
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(res.data);
      });
      const format = res.data.type === 'image/png' ? 'PNG' : res.data.type === 'image/webp' ? 'WEBP' : 'JPEG';
      doc.addImage(dataUrl, format, 15, y, 80, 60, undefined, 'FAST');
      y += 66;
    }
  } catch { /* report is still useful without the photo */ }

  line(`Crop: ${detection.crop?.name || disease.crop?.name || 'Unknown'}`, 12, true);
  line(`Result: ${disease.name || 'Unidentified'}${detection.status === 'uncertain' ? ' (UNCERTAIN — low confidence, not a confirmed diagnosis)' : ''}`, 12, true);
  line(`Confidence: ${pct(detection.confidence)}`);
  line(`Status: ${detection.status} · Healthy: ${detection.isHealthy == null ? 'unknown' : detection.isHealthy ? 'yes' : 'no'}`);
  line(`Scanned: ${fmtDate(detection.createdAt)}`);
  if (detection.aiModel) line(`Model: ${detection.aiModel}${detection.provider ? ` via ${detection.provider}` : ''}`);
  if (detection.warning) { y += 2; line(`Warning: ${detection.warning}`, 11, true); }

  if (Array.isArray(detection.topPredictions) && detection.topPredictions.length) {
    y += 3; line('Top predictions', 13, true, 8);
    detection.topPredictions.forEach((p) => line(`${p.rank}. ${p.crop ? `${p.crop} — ` : ''}${p.diseaseName || p.label} (${pct(p.confidence)})`));
  }
  if (disease.description) { y += 3; line('Description', 13, true, 8); line(disease.description); }
  if (disease.causes) { y += 3; line('Causes', 13, true, 8); line(disease.causes); }
  if (disease.symptoms?.length) {
    y += 3; line('Symptoms', 13, true, 8);
    disease.symptoms.forEach((s) => line(`• ${s.symptom}${s.description ? ` — ${s.description}` : ''}`));
  }
  if (disease.treatments?.length) {
    y += 3; line('Treatments & prevention (from disease library)', 13, true, 8);
    disease.treatments.forEach((t) => {
      line(`• [${t.treatmentType || 'general'}] ${t.description || ''}`);
      if (t.applicationInstructions) line(`  Application: ${t.applicationInstructions}`);
      if (t.safetyWarnings) line(`  Safety: ${t.safetyWarnings}`);
    });
  }
  y += 5;
  line('Disclaimer: AI results are decision support, not a confirmed diagnosis. Confirm with a local agricultural extension officer and always follow product labels.', 9);
  doc.save(`plantcare-detection-${detection.id}.pdf`);
}

function FeedbackForm({ detectionId }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { setError('Please choose a star rating.'); return; }
    setBusy(true); setError(null);
    try {
      await client.post('/feedback', { detectionId: Number(detectionId), rating, comment: comment.trim() || undefined });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err, 'Could not save your feedback.'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-forest-700 dark:text-leaf-400" role="status">
        <CheckCircle2 className="h-5 w-5" /> Thanks — your feedback helps improve PlantCare AI.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex items-center gap-1" role="radiogroup" aria-label="Rate this result">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value} type="button" role="radio" aria-checked={rating === value}
            aria-label={`${value} star${value === 1 ? '' : 's'}`}
            onClick={() => setRating(value)}
            onMouseEnter={() => setHover(value)} onMouseLeave={() => setHover(0)}
            className="rounded-lg p-1 transition hover:scale-110"
          >
            <Star className={`h-7 w-7 ${(hover || rating) >= value ? 'fill-amber-400 text-amber-400' : 'text-stone-300 dark:text-stone-600'}`} />
          </button>
        ))}
        <span className="muted ml-2 text-sm">{rating ? `${rating} / 5` : 'Was this result accurate?'}</span>
      </div>
      <textarea
        className="input" rows="3" value={comment} onChange={(e) => setComment(e.target.value)}
        placeholder="Optional comment — e.g. what you observed in the field"
        aria-label="Feedback comment"
      />
      {error && <p className="text-sm text-red-600 dark:text-red-300" role="alert">{error}</p>}
      <button type="submit" className="btn-secondary" disabled={busy}>
        {busy && <Spinner className="h-4 w-4" />} Submit feedback
      </button>
    </form>
  );
}

export default function ResultDetail() {
  const { id } = useParams();
  const [detection, setDetection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await client.get(`/detections/${id}`);
      setDetection(dataOf(res));
    } catch (err) {
      setError(errorMessage(err, 'Could not load this detection.'));
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState message="Loading detection result…" />;
  if (error || !detection) {
    return <><PageHeader title="Detection result" /><ErrorState message={error || 'Detection not found.'} onRetry={load} /></>;
  }

  const disease = detection.disease;
  const uncertain = detection.status === 'uncertain';
  const healthy = detection.isHealthy === true;
  const treatments = disease?.treatments || [];
  const prevention = treatments.filter((t) => /prevent/i.test(t.treatmentType || ''));
  const safetyNotes = treatments.filter((t) => t.safetyWarnings);

  const statusBanner = uncertain
    ? { icon: HelpCircle, cls: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100', title: 'Uncertain result — not a confirmed diagnosis', text: detection.warning || 'Confidence was below the threshold for this scan. Treat the match below as a possibility only, retake the photo in better light, and consider asking an extension officer.' }
    : healthy
      ? { icon: CheckCircle2, cls: 'border-forest-200 bg-forest-50 text-forest-900 dark:border-forest-800 dark:bg-forest-900/50 dark:text-forest-100', title: 'This leaf looks healthy', text: 'The model classified this leaf as healthy. Keep monitoring — a single photo cannot rule out early or internal problems.' }
      : { icon: AlertTriangle, cls: 'border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100', title: 'Disease detected', text: detection.warning || 'Review the symptoms and treatments below, and confirm in the field before applying any treatment.' };

  return (
    <div>
      <Link to="/history" className="muted mb-4 inline-flex items-center gap-1.5 text-sm font-medium hover:opacity-80">
        <ArrowLeft className="h-4 w-4" /> Back to history
      </Link>
      <PageHeader
        title={disease?.name || 'Detection result'}
        subtitle={`${detection.crop?.name || disease?.crop?.name || 'Unknown crop'} · Scanned ${fmtDate(detection.createdAt)}`}
        action={(
          <div className="flex flex-wrap gap-2">
            <Link to={`/chat?detectionId=${detection.id}`} className="btn-secondary"><MessageCircle className="h-4 w-4" /> Ask assistant</Link>
            <button
              type="button" className="btn-primary" disabled={pdfBusy}
              onClick={async () => { setPdfBusy(true); try { await downloadPdf(detection); } finally { setPdfBusy(false); } }}
            >
              {pdfBusy ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} PDF report
            </button>
          </div>
        )}
      />

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className={`mb-6 flex gap-3 rounded-3xl border px-5 py-4 ${statusBanner.cls}`} role="status">
        <statusBanner.icon className="mt-0.5 h-6 w-6 shrink-0" />
        <div>
          <p className="font-semibold">{statusBanner.title}</p>
          <p className="mt-1 text-sm leading-relaxed">{statusBanner.text}</p>
        </div>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            {detection.imageUrl ? (
              <img src={resolveImageUrl(detection.imageUrl)} crossOrigin="use-credentials" alt="Scanned leaf" className="max-h-96 w-full object-contain surface-muted" />
            ) : (
              <div className="surface-muted flex h-56 items-center justify-center"><Leaf className="h-14 w-14 text-forest-400" /></div>
            )}
            <div className="space-y-4 p-6">
              <div>
                <div className="mb-1 flex items-baseline justify-between">
                  <span className="muted text-sm font-medium">Model confidence</span>
                  <span className="text-2xl font-bold">{pct(detection.confidence)}</span>
                </div>
                <ConfidenceBar confidence={detection.confidence} />
                {detection.threshold != null && (
                  <p className="muted mt-1.5 text-xs">Results below {pct(detection.threshold)} confidence are marked uncertain.</p>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="muted">Crop</dt><dd className="font-medium">{detection.crop?.name || disease?.crop?.name || '—'}</dd></div>
                <div><dt className="muted">Status</dt><dd><Badge value={uncertain ? 'uncertain' : healthy ? 'healthy' : 'diseased'}>{uncertain ? 'Uncertain' : healthy ? 'Healthy' : 'Diseased'}</Badge></dd></div>
                {disease?.severity && <div><dt className="muted">Severity</dt><dd><Badge value={disease.severity} /></dd></div>}
                {detection.inferenceTimeMs != null && <div><dt className="muted">Analysis time</dt><dd className="font-medium">{Math.round(detection.inferenceTimeMs)} ms</dd></div>}
                {detection.aiModel && <div className="col-span-2"><dt className="muted">Model</dt><dd className="break-all font-medium">{detection.aiModel}{detection.provider ? ` · ${detection.provider}` : ''}</dd></div>}
              </dl>
            </div>
          </section>

          <Section title="Top predictions">
            {detection.topPredictions?.length ? (
              <ol className="space-y-4">
                {detection.topPredictions.map((p) => (
                  <li key={p.rank}>
                    <div className="mb-1 flex items-baseline justify-between gap-3">
                      <span className="font-medium">
                        {p.rank}. {p.crop ? `${p.crop} — ` : ''}{p.diseaseName || p.label}
                      </span>
                      <span className="font-semibold">{pct(p.confidence)}</span>
                    </div>
                    <ConfidenceBar confidence={p.confidence} />
                    {p.diseaseId && <Link to={`/diseases/${p.diseaseId}`} className="mt-1 inline-block text-xs font-semibold text-forest-700 hover:underline dark:text-leaf-400">View in disease library</Link>}
                  </li>
                ))}
              </ol>
            ) : <EmptyNote>No alternative predictions were returned for this scan.</EmptyNote>}
          </Section>
        </div>

        <div className="space-y-6">
          {!disease ? (
            <Section title="Disease details">
              <EmptyNote>
                The model result could not be matched to a disease-library entry, so no symptoms or
                treatments are shown. Consider reporting this scan for manual review.
              </EmptyNote>
              <Link to="/report" className="btn-secondary mt-4">Report a problem</Link>
            </Section>
          ) : (
            <>
              <Section title="About this condition">
                {disease.scientificName && <p className="muted mb-2 italic">{disease.scientificName}</p>}
                {disease.description ? <p>{disease.description}</p> : <EmptyNote>No description recorded in the disease library yet.</EmptyNote>}
                <Link to={`/diseases/${disease.id}`} className="mt-3 inline-block font-semibold text-forest-700 hover:underline dark:text-leaf-400">
                  Open full library entry
                </Link>
              </Section>

              <Section title="Symptoms to look for">
                {disease.symptoms?.length ? (
                  <ul className="list-disc space-y-2 pl-5">
                    {disease.symptoms.map((s) => (
                      <li key={s.id ?? s.symptom}><span className="font-medium">{s.symptom}</span>{s.description ? ` — ${s.description}` : ''}</li>
                    ))}
                  </ul>
                ) : <EmptyNote>No symptoms recorded in the disease library yet.</EmptyNote>}
              </Section>

              <Section title="Causes">
                {disease.causes ? <p>{disease.causes}</p> : <EmptyNote>No cause information recorded in the disease library yet.</EmptyNote>}
              </Section>

              <Section title="Treatments">
                {treatments.length ? (
                  <ul className="space-y-4">
                    {treatments.map((t) => (
                      <li key={t.id ?? `${t.treatmentType}-${t.description}`} className="surface-muted rounded-2xl p-4">
                        <Badge value="completed">{t.treatmentType || 'General'}</Badge>
                        {t.description && <p className="mt-2">{t.description}</p>}
                        {t.applicationInstructions && <p className="mt-1.5"><span className="font-medium">Application:</span> {t.applicationInstructions}</p>}
                        {t.safetyWarnings && (
                          <p className="mt-1.5 flex gap-1.5 text-amber-800 dark:text-amber-200">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> <span><span className="font-medium">Safety:</span> {t.safetyWarnings}</span>
                          </p>
                        )}
                        {t.sourceUrl && <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="mt-1.5 inline-block font-medium text-forest-700 hover:underline dark:text-leaf-400">Source</a>}
                      </li>
                    ))}
                  </ul>
                ) : <EmptyNote>No treatments recorded in the disease library yet. Ask the crop assistant or a local extension officer for guidance.</EmptyNote>}
              </Section>

              <Section title="Prevention">
                {prevention.length ? (
                  <ul className="list-disc space-y-2 pl-5">
                    {prevention.map((t) => <li key={t.id ?? t.description}>{t.description}{t.applicationInstructions ? ` — ${t.applicationInstructions}` : ''}</li>)}
                  </ul>
                ) : <EmptyNote>No specific prevention guidance is recorded for this condition in the library yet.</EmptyNote>}
              </Section>
            </>
          )}

          <Section title="Safety & next steps">
            <ul className="list-disc space-y-2 pl-5">
              {safetyNotes.map((t) => <li key={t.id ?? t.safetyWarnings}>{t.safetyWarnings}</li>)}
              <li>Confirm the diagnosis in the field — compare the symptoms above with what you see on the plant{uncertain ? ', and retake the photo in better light' : ''}.</li>
              <li>For any chemical treatment, follow the product label exactly and check local regulations; never exceed the labelled dose.</li>
              <li>If the problem is spreading or you are unsure, contact your local agricultural extension service before treating.</li>
              <li>Scan again in a few days to track whether the condition is improving.</li>
            </ul>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/detect" className="btn-secondary">Scan another leaf</Link>
              <Link to={`/chat?detectionId=${detection.id}`} className="btn-secondary"><MessageCircle className="h-4 w-4" /> Ask the assistant</Link>
            </div>
          </Section>

          <Section title="Rate this result">
            <FeedbackForm detectionId={detection.id} />
          </Section>
        </div>
      </div>
    </div>
  );
}
