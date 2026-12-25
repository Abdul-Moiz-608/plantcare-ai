import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, History as HistoryIcon, ScanSearch, Search, Sprout, Trash2 } from 'lucide-react';
import client, { asArray, dataOf, errorMessage, fmtDate, metaOf, pct, resolveImageUrl } from '../api/client';
import { Badge, ConfirmDialog, EmptyState, ErrorState, LoadingState, PageHeader, Pagination, Spinner } from '../components/common/ui';

function toCsv(rows) {
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const header = ['ID', 'Date', 'Crop', 'Disease', 'Confidence %', 'Status', 'Healthy', 'Model'];
  const lines = rows.map((d) => [
    d.id, d.createdAt, d.crop?.name || d.disease?.crop?.name || '', d.disease?.name || '',
    d.confidence != null ? (d.confidence * 100).toFixed(1) : '', d.status,
    d.isHealthy == null ? '' : d.isHealthy ? 'yes' : 'no', d.aiModel || '',
  ].map(escape).join(','));
  return [header.map(escape).join(','), ...lines].join('\n');
}

export default function History() {
  const [detections, setDetections] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const params = { page, limit: 12, sort: 'createdAt', order: 'desc' };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      const res = await client.get('/detections', { params });
      setDetections(asArray(dataOf(res)));
      setMeta(metaOf(res));
    } catch (err) {
      setError(errorMessage(err, 'Could not load your detection history.'));
    } finally { setLoading(false); }
  }, [page, search, status]);

  useEffect(() => {
    const id = setTimeout(load, search ? 350 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await client.delete(`/detections/${toDelete.id}`);
      setToDelete(null);
      setNotice('Detection deleted.');
      load();
    } catch (err) {
      setNotice(errorMessage(err, 'Could not delete that detection.'));
      setToDelete(null);
    } finally { setDeleting(false); }
  };

  const exportCsv = async () => {
    setExporting(true); setNotice(null);
    try {
      const params = { page: 1, limit: 100, sort: 'createdAt', order: 'desc' };
      if (search.trim()) params.search = search.trim();
      if (status) params.status = status;
      const res = await client.get('/detections', { params });
      const rows = asArray(dataOf(res));
      if (!rows.length) { setNotice('Nothing to export for the current filter.'); return; }
      const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'plantcare-history.csv';
      a.click();
      URL.revokeObjectURL(url);
      if (metaOf(res)?.total > rows.length) setNotice(`Exported the most recent ${rows.length} of ${metaOf(res).total} matching detections.`);
    } catch (err) {
      setNotice(errorMessage(err, 'CSV export failed.'));
    } finally { setExporting(false); }
  };

  return (
    <div>
      <PageHeader
        title="Detection history"
        subtitle="Every leaf you have scanned, newest first."
        action={(
          <button type="button" className="btn-secondary" onClick={exportCsv} disabled={exporting}>
            {exporting ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Export CSV
          </button>
        )}
      />

      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-[1fr_220px]">
        <div className="relative">
          <Search className="muted pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input className="input pl-9" placeholder="Search crop or disease…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search history" />
        </div>
        <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="completed">Completed</option>
          <option value="uncertain">Uncertain</option>
        </select>
      </div>

      {notice && <p className="surface-muted mb-4 rounded-xl px-4 py-3 text-sm" role="status">{notice}</p>}

      {loading ? <LoadingState message="Loading history…" />
        : error ? <ErrorState message={error} onRetry={load} />
        : detections.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title={search || status ? 'No detections match this filter' : 'No detections yet'}
            message={search || status ? 'Try clearing the search or status filter.' : 'Your scans will appear here once you analyse your first leaf.'}
            action={!search && !status && <Link to="/detect" className="btn-primary mt-2"><ScanSearch className="h-4 w-4" /> Scan a leaf</Link>}
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {detections.map((detection) => (
                <article key={detection.id} className="card overflow-hidden">
                  <Link to={`/results/${detection.id}`} className="block">
                    {detection.imageUrl ? (
                      <img src={resolveImageUrl(detection.imageUrl)} crossOrigin="use-credentials" alt="" className="h-40 w-full object-cover surface-muted" loading="lazy" />
                    ) : (
                      <span className="surface-muted flex h-40 items-center justify-center"><Sprout className="h-12 w-12 text-forest-400" /></span>
                    )}
                  </Link>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="muted text-xs font-semibold uppercase tracking-wide">{detection.crop?.name || detection.disease?.crop?.name || 'Unknown crop'}</p>
                        <h2 className="mt-0.5 truncate font-semibold">{detection.disease?.name || 'Unidentified'}</h2>
                      </div>
                      <Badge value={detection.status === 'uncertain' ? 'uncertain' : detection.isHealthy ? 'healthy' : 'diseased'}>
                        {detection.status === 'uncertain' ? 'Uncertain' : detection.isHealthy ? 'Healthy' : 'Diseased'}
                      </Badge>
                    </div>
                    <p className="muted mt-2 text-sm">Confidence {pct(detection.confidence)} · {fmtDate(detection.createdAt)}</p>
                    <div className="mt-4 flex gap-2">
                      <Link to={`/results/${detection.id}`} className="btn-secondary flex-1 px-3 py-2">View result</Link>
                      <button type="button" className="btn-secondary px-3 py-2 text-red-600" onClick={() => setToDelete(detection)} aria-label={`Delete detection ${detection.id}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <Pagination meta={meta} page={page} onPage={setPage} />
          </>
        )}

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this detection?"
        message="The scan, its photo and any feedback on it will be permanently removed."
        busy={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
