import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardList, Send, Sprout, Trash2 } from 'lucide-react';
import client, { asArray, dataOf, errorMessage, fmtDate, metaOf, resolveImageUrl } from '../api/client';
import { Badge, ConfirmDialog, EmptyState, ErrorState, LoadingState, PageHeader, Pagination, Spinner } from '../components/common/ui';
import { ImageUploader } from '../components/detection/Uploader';

function useCrops() {
  const [crops, setCrops] = useState([]);
  useEffect(() => {
    client.get('/crops', { params: { page: 1, limit: 100, sort: 'name', order: 'asc' } })
      .then((res) => setCrops(asArray(dataOf(res))))
      .catch(() => setCrops([]));
  }, []);
  return crops;
}

export function ReportForm() {
  const navigate = useNavigate();
  const crops = useCrops();
  const [description, setDescription] = useState('');
  const [cropId, setCropId] = useState('');
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Please describe the problem in a little more detail (at least 10 characters).');
      return;
    }
    setBusy(true); setError(null);
    try {
      const form = new FormData();
      form.append('description', description.trim());
      if (cropId) form.append('cropId', cropId);
      if (image) form.append('image', image);
      await client.post('/reports', form);
      setDone(true);
      setTimeout(() => navigate('/reports'), 1200);
    } catch (err) {
      setError(errorMessage(err, 'Could not submit your report.'));
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center" role="status">
        <CheckCircle2 className="h-12 w-12 text-leaf-500" />
        <h1 className="font-display text-2xl font-semibold">Report submitted</h1>
        <p className="muted text-sm">Taking you to your reports…</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Report a problem"
        subtitle="Something the scanner could not identify, or a problem spreading in your field? Describe it here for review."
      />
      <form onSubmit={submit} className="card max-w-2xl space-y-5 p-6">
        {error && (
          <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
        )}
        <div>
          <label className="label" htmlFor="report-crop">Crop (optional)</label>
          <select id="report-crop" className="input" value={cropId} onChange={(e) => setCropId(e.target.value)}>
            <option value="">Not sure / other</option>
            {crops.map((crop) => <option key={crop.id} value={crop.id}>{crop.name}</option>)}
          </select>
          {crops.length === 0 && <p className="muted mt-1.5 text-xs">Crop list unavailable right now — you can still submit the report without one.</p>}
        </div>
        <div>
          <label className="label" htmlFor="report-description">What is happening?</label>
          <textarea
            id="report-description" className="input" rows="5" value={description}
            onChange={(e) => setDescription(e.target.value)} required
            placeholder="Describe the symptoms, which part of the plant is affected, how many plants, and when you first noticed it…"
          />
        </div>
        <div>
          <span className="label">Photo (optional)</span>
          <ImageUploader file={image} onChange={setImage} disabled={busy} />
        </div>
        <button type="submit" className="btn-primary px-6 py-3" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />} Submit report
        </button>
      </form>
    </div>
  );
}

export function ReportList() {
  const [reports, setReports] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = { page, limit: 10, sort: 'createdAt', order: 'desc' };
      if (status) params.status = status;
      const res = await client.get('/reports', { params });
      setReports(asArray(dataOf(res)));
      setMeta(metaOf(res));
    } catch (err) {
      setError(errorMessage(err, 'Could not load your reports.'));
    } finally { setLoading(false); }
  }, [page, status]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await client.delete(`/reports/${toDelete.id}`);
      setToDelete(null);
      setNotice('Report deleted.');
      load();
    } catch (err) {
      setNotice(errorMessage(err, 'Could not delete that report.'));
      setToDelete(null);
    } finally { setDeleting(false); }
  };

  return (
    <div>
      <PageHeader
        title="My reports"
        subtitle="Problems you have reported and where each one stands."
        action={<Link to="/report" className="btn-primary"><Send className="h-4 w-4" /> New report</Link>}
      />
      <div className="card mb-6 max-w-xs p-4">
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter reports by status">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="reviewing">Reviewing</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      {notice && <p className="surface-muted mb-4 rounded-xl px-4 py-3 text-sm" role="status">{notice}</p>}

      {loading ? <LoadingState message="Loading reports…" />
        : error ? <ErrorState message={error} onRetry={load} />
        : reports.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={status ? 'No reports with this status' : 'No reports yet'}
            message="If the scanner cannot identify a problem, report it here for manual review."
            action={<Link to="/report" className="btn-primary mt-2">Report a problem</Link>}
          />
        ) : (
          <>
            <div className="space-y-4">
              {reports.map((report) => (
                <article key={report.id} className="card flex gap-4 p-5">
                  {report.imageUrl ? (
                    <img src={resolveImageUrl(report.imageUrl)} crossOrigin="use-credentials" alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover surface-muted" loading="lazy" />
                  ) : (
                    <span className="surface-muted flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl"><Sprout className="h-8 w-8 text-forest-400" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{report.crop?.name || 'Unspecified crop'}</h2>
                      <Badge value={report.status} />
                    </div>
                    <p className="muted mt-1 line-clamp-3 text-sm">{report.description}</p>
                    <p className="muted mt-2 text-xs">Submitted {fmtDate(report.createdAt)}</p>
                  </div>
                  <button type="button" className="btn-secondary h-fit px-3 py-2 text-red-600" onClick={() => setToDelete(report)} aria-label={`Delete report ${report.id}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </article>
              ))}
            </div>
            <Pagination meta={meta} page={page} onPage={setPage} />
          </>
        )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this report?"
        message="The report and its photo will be permanently removed."
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
