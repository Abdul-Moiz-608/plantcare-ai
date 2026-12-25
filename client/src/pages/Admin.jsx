import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, ClipboardList, Pencil, Plus, ShieldAlert, Sprout, Star, Trash2, Users,
} from 'lucide-react';
import client, { asArray, dataOf, errorMessage, fmtDate, metaOf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Badge, ConfirmDialog, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Pagination, Spinner,
} from '../components/common/ui';

const tabs = [
  { id: 'users', label: 'Users', icon: Users },
  { id: 'crops', label: 'Crops', icon: Sprout },
  { id: 'diseases', label: 'Diseases', icon: BookOpen },
  { id: 'reports', label: 'Reports', icon: ClipboardList },
  { id: 'feedback', label: 'Feedback', icon: Star },
];

function useList(url, params = {}) {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const paramsKey = JSON.stringify(params);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await client.get(url, { params: { page, limit: 20, ...JSON.parse(paramsKey) } });
      setItems(asArray(dataOf(res)));
      setMeta(metaOf(res));
    } catch (err) {
      setError(errorMessage(err, `Could not load ${url}.`));
    } finally { setLoading(false); }
  }, [url, page, paramsKey]);

  useEffect(() => { load(); }, [load]);
  return { items, meta, page, setPage, loading, error, reload: load };
}

function ListShell({ state, emptyTitle, emptyMessage, children }) {
  if (state.loading) return <LoadingState />;
  if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />;
  if (!state.items.length) return <EmptyState title={emptyTitle} message={emptyMessage} />;
  return (
    <>
      {children}
      <Pagination meta={state.meta} page={state.page} onPage={state.setPage} />
    </>
  );
}

function UsersTab({ notify }) {
  const { user: me } = useAuth();
  const state = useList('/admin/users', { sort: 'createdAt', order: 'desc' });
  const [toDelete, setToDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const changeRole = async (user, role) => {
    setBusyId(user.id);
    try {
      await client.patch(`/admin/users/${user.id}`, { role });
      notify(`${user.name} is now ${role === 'admin' ? 'an admin' : 'a farmer'}.`);
      state.reload();
    } catch (err) { notify(errorMessage(err, 'Could not change that role.'), true); }
    finally { setBusyId(null); }
  };

  const handleDelete = async () => {
    try {
      await client.delete(`/admin/users/${toDelete.id}`);
      notify('User deleted.');
      state.reload();
    } catch (err) { notify(errorMessage(err, 'Could not delete that user.'), true); }
    finally { setToDelete(null); }
  };

  return (
    <ListShell state={state} emptyTitle="No users" emptyMessage="Registered users will appear here.">
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead><tr className="muted border-b border-token text-xs uppercase tracking-wide">
            <th className="px-5 py-3 font-semibold">User</th><th className="px-5 py-3 font-semibold">Role</th>
            <th className="px-5 py-3 font-semibold">Joined</th><th className="px-5 py-3 font-semibold">Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {state.items.map((user) => (
              <tr key={user.id}>
                <td className="px-5 py-3.5">
                  <p className="font-medium">{user.name}{user.id === me?.id && <span className="muted"> (you)</span>}</p>
                  <p className="muted text-xs">{user.email}</p>
                </td>
                <td className="px-5 py-3.5"><Badge value={user.role} /></td>
                <td className="muted px-5 py-3.5">{fmtDate(user.createdAt)}</td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <select
                      className="input w-32 py-1.5" value={user.role} disabled={busyId === user.id || user.id === me?.id}
                      onChange={(e) => changeRole(user, e.target.value)} aria-label={`Role for ${user.name}`}
                    >
                      <option value="farmer">Farmer</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="button" className="btn-secondary px-2.5 py-1.5 text-red-600" disabled={user.id === me?.id}
                      onClick={() => setToDelete(user)} aria-label={`Delete ${user.name}`}
                      title={user.id === me?.id ? 'You cannot delete your own account' : 'Delete user'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!toDelete} title="Delete this user?" message={`${toDelete?.name} (${toDelete?.email}) and their data will be permanently removed.`} onCancel={() => setToDelete(null)} onConfirm={handleDelete} />
    </ListShell>
  );
}

const emptyCrop = { name: '', scientificName: '', description: '', image: '' };

function CropsTab({ notify }) {
  const state = useList('/crops', { sort: 'name', order: 'asc' });
  const [editing, setEditing] = useState(null); // null | 'new' | crop
  const [form, setForm] = useState(emptyCrop);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const open = (crop) => {
    setEditing(crop || 'new');
    setForm(crop ? { name: crop.name || '', scientificName: crop.scientificName || '', description: crop.description || '', image: crop.image || '' } : emptyCrop);
  };

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const payload = { ...form, image: form.image || undefined };
      if (editing === 'new') await client.post('/crops', payload);
      else await client.put(`/crops/${editing.id}`, payload);
      notify(editing === 'new' ? 'Crop created.' : 'Crop updated.');
      setEditing(null); state.reload();
    } catch (err) { notify(errorMessage(err, 'Could not save that crop.'), true); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    try { await client.delete(`/crops/${toDelete.id}`); notify('Crop deleted.'); state.reload(); }
    catch (err) { notify(errorMessage(err, 'Could not delete that crop.'), true); }
    finally { setToDelete(null); }
  };

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button type="button" className="btn-primary" onClick={() => open(null)}><Plus className="h-4 w-4" /> Add crop</button>
      </div>
      <ListShell state={state} emptyTitle="No crops yet" emptyMessage="Add the first crop, or seed the database from the server setup.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {state.items.map((crop) => (
            <article key={crop.id} className="card p-5">
              <h3 className="font-semibold">{crop.name}</h3>
              {crop.scientificName && <p className="muted text-sm italic">{crop.scientificName}</p>}
              {crop.description && <p className="muted mt-2 line-clamp-3 text-sm">{crop.description}</p>}
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn-secondary px-3 py-2" onClick={() => open(crop)}><Pencil className="h-4 w-4" /> Edit</button>
                <button type="button" className="btn-secondary px-3 py-2 text-red-600" onClick={() => setToDelete(crop)} aria-label={`Delete ${crop.name}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            </article>
          ))}
        </div>
      </ListShell>
      <Modal open={!!editing} title={editing === 'new' ? 'Add crop' : 'Edit crop'} onClose={() => setEditing(null)}>
        <form onSubmit={save} className="space-y-4">
          <div><label className="label" htmlFor="crop-name">Name</label>
            <input id="crop-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="crop-scientific">Scientific name</label>
            <input id="crop-scientific" className="input" value={form.scientificName} onChange={(e) => setForm({ ...form, scientificName: e.target.value })} /></div>
          <div><label className="label" htmlFor="crop-description">Description</label>
            <textarea id="crop-description" className="input" rows="3" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div><label className="label" htmlFor="crop-image">Image URL (optional)</label>
            <input id="crop-image" className="input" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} placeholder="https://…" /></div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save crop</button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!toDelete} title="Delete this crop?" message={`${toDelete?.name} and its disease entries may be removed. This cannot be undone.`} onCancel={() => setToDelete(null)} onConfirm={handleDelete} />
    </div>
  );
}

const emptyDisease = {
  name: '', cropId: '', modelLabel: '', scientificName: '', description: '',
  causes: '', severity: 'moderate', isHealthy: false, symptomsText: '', treatmentsText: '',
};

const symptomsToText = (symptoms = []) => symptoms.map((s) => [s.symptom, s.description].filter(Boolean).join(' | ')).join('\n');
const treatmentsToText = (treatments = []) => treatments
  .map((t) => [t.treatmentType, t.description, t.applicationInstructions, t.safetyWarnings].map((v) => v || '').join(' | ').replace(/(\s*\|\s*)+$/, ''))
  .join('\n');
const parseSymptoms = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
  const [symptom, ...rest] = line.split('|').map((p) => p.trim());
  return { symptom, description: rest.join(' | ') || undefined };
});
const parseTreatments = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
  const [treatmentType, description, applicationInstructions, safetyWarnings] = line.split('|').map((p) => p.trim());
  return {
    treatmentType: treatmentType || 'general', description: description || '',
    applicationInstructions: applicationInstructions || undefined,
    safetyWarnings: safetyWarnings || undefined,
  };
});

function DiseasesTab({ notify }) {
  const state = useList('/diseases', { sort: 'name', order: 'asc' });
  const [crops, setCrops] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyDisease);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    client.get('/crops', { params: { page: 1, limit: 100, sort: 'name', order: 'asc' } })
      .then((res) => setCrops(asArray(dataOf(res)))).catch(() => setCrops([]));
  }, []);

  const open = async (disease) => {
    if (!disease) { setEditing('new'); setForm({ ...emptyDisease, cropId: crops[0]?.id || '' }); return; }
    // Fetch the full record so symptoms/treatments can be edited.
    let full = disease;
    try { full = dataOf(await client.get(`/diseases/${disease.id}`)) || disease; } catch { /* fall back to list row */ }
    setEditing(full);
    setForm({
      name: full.name || '', cropId: full.cropId || full.crop?.id || '', modelLabel: full.modelLabel || '',
      scientificName: full.scientificName || '', description: full.description || '', causes: full.causes || '',
      severity: full.severity || 'moderate', isHealthy: !!full.isHealthy,
      symptomsText: symptomsToText(full.symptoms), treatmentsText: treatmentsToText(full.treatments),
    });
  };

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const payload = {
        name: form.name, cropId: Number(form.cropId), modelLabel: form.modelLabel || undefined,
        scientificName: form.scientificName || undefined, description: form.description || undefined,
        causes: form.causes || undefined, severity: form.isHealthy ? 'none' : form.severity,
        isHealthy: form.isHealthy,
        symptoms: parseSymptoms(form.symptomsText),
        treatments: parseTreatments(form.treatmentsText),
      };
      if (editing === 'new') await client.post('/diseases', payload);
      else await client.put(`/diseases/${editing.id}`, payload);
      notify(editing === 'new' ? 'Disease created.' : 'Disease updated.');
      setEditing(null); state.reload();
    } catch (err) { notify(errorMessage(err, 'Could not save that disease.'), true); }
    finally { setBusy(false); }
  };

  const handleDelete = async () => {
    try { await client.delete(`/diseases/${toDelete.id}`); notify('Disease deleted.'); state.reload(); }
    catch (err) { notify(errorMessage(err, 'Could not delete that disease.'), true); }
    finally { setToDelete(null); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button type="button" className="btn-primary" onClick={() => open(null)}><Plus className="h-4 w-4" /> Add disease</button>
      </div>
      <ListShell state={state} emptyTitle="No diseases yet" emptyMessage="Add disease entries manually, or seed the database from the server setup.">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead><tr className="muted border-b border-token text-xs uppercase tracking-wide">
              <th className="px-5 py-3 font-semibold">Disease</th><th className="px-5 py-3 font-semibold">Crop</th>
              <th className="px-5 py-3 font-semibold">Severity</th><th className="px-5 py-3 font-semibold">Model label</th>
              <th className="px-5 py-3 font-semibold">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-[var(--border)]">
              {state.items.map((disease) => (
                <tr key={disease.id}>
                  <td className="px-5 py-3.5 font-medium">{disease.name}</td>
                  <td className="muted px-5 py-3.5">{disease.crop?.name || '—'}</td>
                  <td className="px-5 py-3.5"><Badge value={disease.isHealthy ? 'healthy' : disease.severity}>{disease.isHealthy ? 'Healthy' : disease.severity}</Badge></td>
                  <td className="muted max-w-[220px] truncate px-5 py-3.5 font-mono text-xs">{disease.modelLabel || '—'}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex gap-2">
                      <button type="button" className="btn-secondary px-2.5 py-1.5" onClick={() => open(disease)} aria-label={`Edit ${disease.name}`}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className="btn-secondary px-2.5 py-1.5 text-red-600" onClick={() => setToDelete(disease)} aria-label={`Delete ${disease.name}`}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ListShell>

      <Modal open={!!editing} title={editing === 'new' ? 'Add disease' : 'Edit disease'} onClose={() => setEditing(null)} wide>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="disease-name">Name</label>
            <input id="disease-name" className="input" value={form.name} onChange={set('name')} required /></div>
          <div><label className="label" htmlFor="disease-crop">Crop</label>
            <select id="disease-crop" className="input" value={form.cropId} onChange={set('cropId')} required>
              <option value="">Select a crop</option>
              {crops.map((crop) => <option key={crop.id} value={crop.id}>{crop.name}</option>)}
            </select></div>
          <div><label className="label" htmlFor="disease-label">Model label</label>
            <input id="disease-label" className="input font-mono text-xs" value={form.modelLabel} onChange={set('modelLabel')} placeholder="Tomato___Early_blight" /></div>
          <div><label className="label" htmlFor="disease-scientific">Scientific name</label>
            <input id="disease-scientific" className="input" value={form.scientificName} onChange={set('scientificName')} /></div>
          <div><label className="label" htmlFor="disease-severity">Severity</label>
            <select id="disease-severity" className="input" value={form.severity} onChange={set('severity')} disabled={form.isHealthy}>
              <option value="low">Low</option><option value="moderate">Moderate</option>
              <option value="high">High</option><option value="none">None</option>
            </select></div>
          <label className="flex items-end gap-2 pb-2.5 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 accent-forest-700" checked={form.isHealthy} onChange={set('isHealthy')} />
            Healthy class (not a disease)
          </label>
          <div className="sm:col-span-2"><label className="label" htmlFor="disease-description">Description</label>
            <textarea id="disease-description" className="input" rows="3" value={form.description} onChange={set('description')} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="disease-causes">Causes</label>
            <textarea id="disease-causes" className="input" rows="2" value={form.causes} onChange={set('causes')} /></div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="disease-symptoms">Symptoms — one per line</label>
            <textarea id="disease-symptoms" className="input font-mono text-xs" rows="4" value={form.symptomsText} onChange={set('symptomsText')}
              placeholder={'Dark concentric spots | Rings form on older leaves first\nYellowing around lesions'} />
            <p className="muted mt-1 text-xs">Format: symptom | optional description</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="disease-treatments">Treatments — one per line</label>
            <textarea id="disease-treatments" className="input font-mono text-xs" rows="4" value={form.treatmentsText} onChange={set('treatmentsText')}
              placeholder={'cultural | Remove affected leaves | Bag and dispose away from the field | Wash hands afterwards\nprevention | Rotate crops | Avoid planting related crops in the same bed'} />
            <p className="muted mt-1 text-xs">Format: type | description | application instructions | safety warnings. Use type “prevention” for prevention guidance. Never invent chemical dosages.</p>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy && <Spinner className="h-4 w-4" />} Save disease</button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog open={!!toDelete} title="Delete this disease?" message={`${toDelete?.name} will be removed from the library.`} onCancel={() => setToDelete(null)} onConfirm={handleDelete} />
    </div>
  );
}

function ReportsTab({ notify }) {
  const state = useList('/reports', { sort: 'createdAt', order: 'desc' });
  const [busyId, setBusyId] = useState(null);

  const changeStatus = async (report, status) => {
    setBusyId(report.id);
    try {
      await client.put(`/reports/${report.id}`, { status });
      notify(`Report #${report.id} marked ${status}.`);
      state.reload();
    } catch (err) { notify(errorMessage(err, 'Could not update that report.'), true); }
    finally { setBusyId(null); }
  };

  return (
    <ListShell state={state} emptyTitle="No reports" emptyMessage="User-submitted problem reports will appear here.">
      <div className="space-y-4">
        {state.items.map((report) => (
          <article key={report.id} className="card flex flex-wrap items-start gap-4 p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{report.crop?.name || 'Unspecified crop'}</h3>
                <Badge value={report.status} />
                <span className="muted text-xs">#{report.id} · user {report.userId} · {fmtDate(report.createdAt)}</span>
              </div>
              <p className="muted mt-2 text-sm">{report.description}</p>
            </div>
            <select
              className="input w-40" value={report.status} disabled={busyId === report.id}
              onChange={(e) => changeStatus(report, e.target.value)} aria-label={`Status for report ${report.id}`}
            >
              <option value="open">Open</option>
              <option value="reviewing">Reviewing</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </article>
        ))}
      </div>
    </ListShell>
  );
}

function FeedbackTab() {
  const state = useList('/feedback', { sort: 'createdAt', order: 'desc' });
  return (
    <ListShell state={state} emptyTitle="No feedback yet" emptyMessage="Ratings users leave on detection results will appear here.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {state.items.map((item) => (
          <article key={item.id} className="card p-5">
            <div className="flex items-center gap-1" aria-label={`${item.rating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Star key={value} className={`h-4 w-4 ${value <= item.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300 dark:text-stone-600'}`} />
              ))}
            </div>
            <p className="mt-3 text-sm">{item.comment || <span className="muted">No comment left.</span>}</p>
            <p className="muted mt-3 text-xs">
              User {item.userId} · {fmtDate(item.createdAt)}
              {item.detectionId && <> · <Link to={`/results/${item.detectionId}`} className="font-semibold text-forest-700 hover:underline dark:text-leaf-400">View detection</Link></>}
            </p>
          </article>
        ))}
      </div>
    </ListShell>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const [tab, setTab] = useState('users');
  const [notice, setNotice] = useState(null);
  const [adminStats, setAdminStats] = useState(null);

  const notify = useCallback((message, isError = false) => {
    setNotice({ message, isError });
    setTimeout(() => setNotice(null), 5000);
  }, []);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    client.get('/admin/stats').then((res) => setAdminStats(dataOf(res))).catch(() => setAdminStats(null));
  }, [user]);

  if (user?.role !== 'admin') {
    return (
      <div>
        <PageHeader title="Admin" />
        <EmptyState
          icon={ShieldAlert}
          title="Admins only"
          message="Your account does not have administrator access. If you believe this is a mistake, ask an existing admin to update your role."
          action={<Link to="/dashboard" className="btn-primary mt-2">Back to dashboard</Link>}
        />
      </div>
    );
  }

  const statEntries = adminStats && typeof adminStats === 'object'
    ? Object.entries(adminStats).filter(([, v]) => typeof v === 'number')
    : [];

  return (
    <div>
      <PageHeader title="Admin panel" subtitle="Manage users, the crop and disease catalogue, reports and feedback." />
      {statEntries.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statEntries.slice(0, 8).map(([key, value]) => (
            <div key={key} className="card p-5">
              <p className="muted text-sm font-medium capitalize">{key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^total /i, 'Total ')}</p>
              <p className="mt-1 text-3xl font-bold">{value}</p>
            </div>
          ))}
        </div>
      )}
      {notice && (
        <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${notice.isError ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300' : 'bg-forest-50 text-forest-800 dark:bg-forest-900/60 dark:text-forest-100'}`} role="status">
          {notice.message}
        </p>
      )}
      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === id ? 'bg-forest-700 text-white dark:bg-leaf-500 dark:text-forest-950' : 'btn-secondary'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      {tab === 'users' && <UsersTab notify={notify} />}
      {tab === 'crops' && <CropsTab notify={notify} />}
      {tab === 'diseases' && <DiseasesTab notify={notify} />}
      {tab === 'reports' && <ReportsTab notify={notify} />}
      {tab === 'feedback' && <FeedbackTab />}
    </div>
  );
}
