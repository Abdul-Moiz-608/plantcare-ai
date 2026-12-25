import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ImagePlus, RefreshCw, Trash2, UploadCloud } from 'lucide-react';

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB client-side guard, matches server MAX_FILE_SIZE default

export function validateImageFile(file) {
  if (!file) return 'Please choose an image first.';
  if (!ACCEPTED_TYPES.includes(file.type)) return 'Only JPG, PNG or WebP images are supported.';
  if (file.size > MAX_FILE_SIZE) return `Image is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum size is 5 MB.`;
  if (file.size === 0) return 'That file appears to be empty.';
  return null;
}

/** Lightweight client-side quality checks: resolution + average brightness. */
function assessQuality(objectUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const warnings = [];
      if (img.naturalWidth < 256 || img.naturalHeight < 256) {
        warnings.push(`This photo is small (${img.naturalWidth}×${img.naturalHeight}px). A closer, higher-resolution shot usually gives a more reliable result.`);
      }
      try {
        const canvas = document.createElement('canvas');
        const size = 64;
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let total = 0;
        for (let i = 0; i < data.length; i += 4) total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const brightness = total / (data.length / 4);
        if (brightness < 45) warnings.push('This photo looks quite dark. Retaking it in daylight may improve accuracy.');
        if (brightness > 235) warnings.push('This photo looks overexposed. Avoid harsh glare on the leaf if you can.');
      } catch { /* canvas tainted or unsupported — skip brightness check */ }
      resolve(warnings);
    };
    img.onerror = () => resolve(['We could not preview this image — it may be corrupted.']);
    img.src = objectUrl;
  });
}

export function ImageUploader({ file, onChange, disabled }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(null);
  const [warnings, setWarnings] = useState([]);

  useEffect(() => {
    if (!file) { setPreview(null); setWarnings([]); return undefined; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    let cancelled = false;
    assessQuality(url).then((w) => { if (!cancelled) setWarnings(w); });
    return () => { cancelled = true; URL.revokeObjectURL(url); };
  }, [file]);

  const accept = useCallback((candidate) => {
    const problem = validateImageFile(candidate);
    if (problem) { setError(problem); return; }
    setError(null);
    onChange(candidate);
  }, [onChange]);

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    accept(e.dataTransfer.files?.[0]);
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled}
        onChange={(e) => { accept(e.target.files?.[0]); e.target.value = ''; }}
      />
      {!file ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed px-6 py-14 text-center transition ${
            dragging ? 'border-leaf-500 bg-forest-50 dark:bg-forest-900/40' : 'border-token surface-muted hover:border-forest-300'
          }`}
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-forest-700 text-white shadow-soft dark:bg-leaf-500 dark:text-forest-950">
            <UploadCloud className="h-8 w-8" />
          </span>
          <span className="font-semibold">Drag &amp; drop a leaf photo here</span>
          <span className="muted text-sm">or click to browse — JPG, PNG or WebP, up to 10 MB</span>
        </button>
      ) : (
        <div
          className="overflow-hidden rounded-3xl border border-token"
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          {preview && <img src={preview} alt="Selected leaf for analysis" className="max-h-[28rem] w-full object-contain surface-muted" />}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="min-w-0 truncate text-sm">
              <span className="font-medium">{file.name}</span>{' '}
              <span className="muted">({(file.size / 1024).toFixed(0)} KB)</span>
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-secondary px-3 py-2" disabled={disabled} onClick={() => inputRef.current?.click()}>
                <RefreshCw className="h-4 w-4" /> Replace
              </button>
              <button type="button" className="btn-secondary px-3 py-2 text-red-600" disabled={disabled} onClick={() => { setError(null); onChange(null); }}>
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      {warnings.map((warning) => (
        <p key={warning} className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200" role="status">
          <ImagePlus className="mt-0.5 h-4 w-4 shrink-0" /> {warning}
        </p>
      ))}
    </div>
  );
}
