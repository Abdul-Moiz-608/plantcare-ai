import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, Camera, Lightbulb, ScanSearch, Settings2, Sun, ZoomIn } from 'lucide-react';
import client, { dataOf, errorCode, errorMessage, errorStatus } from '../api/client';
import { PageHeader, Spinner } from '../components/common/ui';
import { ImageUploader } from '../components/detection/Uploader';

const tips = [
  { icon: Sun, text: 'Photograph in natural daylight and avoid harsh shadows or glare on the leaf.' },
  { icon: ZoomIn, text: 'Fill most of the frame with a single leaf, keeping it sharp and in focus.' },
  { icon: Camera, text: 'Show the affected area clearly — spots, lesions or discolouration should be visible.' },
];

export default function Detect() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [aiNotConfigured, setAiNotConfigured] = useState(false);
  const busy = progress !== null || processing;

  const submit = async () => {
    if (!file || busy) return;
    setError(null); setAiNotConfigured(false); setProgress(0);
    const form = new FormData();
    form.append('image', file);
    try {
      const res = await client.post('/detections', form, {
        onUploadProgress: (event) => {
          if (event.total) {
            const percent = Math.round((event.loaded / event.total) * 100);
            setProgress(percent);
            if (percent >= 100) setProcessing(true);
          }
        },
      });
      const detection = dataOf(res);
      if (detection?.id) navigate(`/results/${detection.id}`);
      else setError('The server responded without a detection result. Please try again.');
    } catch (err) {
      if (errorStatus(err) === 503 && errorCode(err) === 'AI_NOT_CONFIGURED') {
        setAiNotConfigured(true);
      } else {
        setError(errorMessage(err, 'Detection failed. Please try again.'));
      }
    } finally {
      setProgress(null); setProcessing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Detect disease"
        subtitle="Upload a clear photo of a single leaf. The AI will identify the crop and any likely disease, with a confidence score."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
          <ImageUploader file={file} onChange={setFile} disabled={busy} />

          {busy && (
            <div className="mt-5" role="status" aria-live="polite">
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <Spinner className="h-4 w-4 text-forest-600 dark:text-leaf-400" />
                  {processing ? 'Analysing your leaf with the AI model…' : 'Uploading photo…'}
                </span>
                <span className="muted">{progress}%</span>
              </div>
              <div className="surface-muted h-2.5 overflow-hidden rounded-full">
                <div className="h-full rounded-full bg-leaf-500 transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
              {processing && <p className="muted mt-2 text-xs">This can take a few seconds, especially on the first request while the model warms up.</p>}
            </div>
          )}

          {aiNotConfigured && (
            <div className="mt-5 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100" role="alert">
              <p className="flex items-center gap-2 font-semibold"><Settings2 className="h-5 w-5" /> AI detection is not configured yet</p>
              <p className="mt-2 text-sm leading-relaxed">
                The server has no AI provider set up, so no prediction was made and nothing was saved as a result.
                An administrator needs to configure either <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">AI_SERVICE_URL</code> (the
                PlantCare AI service) or <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-xs dark:bg-white/10">HF_TOKEN</code> (Hugging Face)
                in the server environment, then restart the API.
              </p>
              <p className="mt-2 text-sm">
                In the meantime you can browse the <Link to="/diseases" className="font-semibold underline">disease library</Link> or{' '}
                <Link to="/report" className="font-semibold underline">report the problem</Link> for manual review.
              </p>
            </div>
          )}

          {error && (
            <p className="mt-5 flex items-start gap-2 rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </p>
          )}

          <button type="button" onClick={submit} disabled={!file || busy} className="btn-primary mt-6 w-full py-3 text-base sm:w-auto sm:px-8">
            {busy ? <Spinner className="h-5 w-5" /> : <ScanSearch className="h-5 w-5" />}
            {busy ? (processing ? 'Analysing…' : 'Uploading…') : 'Analyse leaf'}
          </button>
        </motion.section>

        <aside className="card h-fit p-6" aria-label="Photo tips">
          <h2 className="flex items-center gap-2 font-semibold"><Lightbulb className="h-5 w-5 text-amber-500" /> Photo tips</h2>
          <ul className="mt-4 space-y-4">
            {tips.map((tip) => (
              <li key={tip.text} className="flex gap-3 text-sm">
                <span className="surface-muted flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-forest-700 dark:text-leaf-400">
                  <tip.icon className="h-5 w-5" />
                </span>
                <span className="muted leading-relaxed">{tip.text}</span>
              </li>
            ))}
          </ul>
          <p className="muted mt-5 border-t border-token pt-4 text-xs leading-relaxed">
            The model recognises the crops in the catalogue. Photos of other plants, or very unclear
            photos, may return an uncertain result — that is the system being honest, not a diagnosis.
          </p>
        </aside>
      </div>
    </div>
  );
}
