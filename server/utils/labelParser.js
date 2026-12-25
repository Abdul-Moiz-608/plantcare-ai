// Robust PlantVillage label parsing + normalization (pure, unit-tested).
const CROP_PREFIXES = [
  'Cherry_(including_sour)', 'Corn_(maize)', 'Pepper,_bell', 'Bell Pepper', 'Bell pepper',
  'Apple', 'Blueberry', 'Cherry', 'Corn', 'Maize', 'Grape', 'Orange', 'Peach', 'Pepper',
  'Potato', 'Raspberry', 'Soybean', 'Squash', 'Strawberry', 'Tomato',
];
const CROP_DISPLAY = {
  apple: 'Apple', blueberry: 'Blueberry', cherry: 'Cherry', cherryincludingsour: 'Cherry',
  corn: 'Corn (Maize)', cornmaize: 'Corn (Maize)', maize: 'Corn (Maize)', grape: 'Grape',
  orange: 'Orange', peach: 'Peach', pepperbell: 'Bell Pepper', bellpepper: 'Bell Pepper',
  pepper: 'Bell Pepper', potato: 'Potato', raspberry: 'Raspberry', soybean: 'Soybean',
  squash: 'Squash', strawberry: 'Strawberry', tomato: 'Tomato',
};
// Compact form: lowercase alphanumerics only, with alias folding so that
// model labels, spaced variants and seeded modelLabels compare equal.
function normalizeLabel(label) {
  let s = String(label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  s = s.replace(/haunglongbing/g, 'huanglongbing');
  // 'Haunglongbing (Citrus greening)' and plain 'Citrus greening' are the same class.
  s = s.includes('huanglongbing') ? s.replace(/citrusgreening/g, '') : s.replace(/citrusgreening/g, 'huanglongbing');
  s = s.replace(/(huanglongbing)+/g, 'huanglongbing')
       .replace(/cherryincludingsour/g, 'cherry')
       .replace(/cornmaize/g, 'corn')
       .replace(/maize/g, 'corn')
       .replace(/pepperbell/g, 'bellpepper');
  return s;
}
function humanize(s) {
  return String(s || '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bEsca\b/g, 'Esca').replace(/\bLeaf Mold\b/g, 'Leaf Mold');
}
function parseLabel(label) {
  const raw = String(label || '').trim();
  let cropPart = ''; let diseasePart = raw;
  if (raw.includes('___')) {
    const idx = raw.indexOf('___');
    cropPart = raw.slice(0, idx); diseasePart = raw.slice(idx + 3);
  } else {
    const lower = raw.toLowerCase();
    const prefix = CROP_PREFIXES.find((p) => lower.startsWith(p.toLowerCase()));
    if (prefix) {
      cropPart = prefix;
      diseasePart = raw.slice(prefix.length).replace(/^[\s_\-:]+/, '');
    } else {
      const parts = raw.split(/[\s_]+/).filter(Boolean);
      cropPart = parts[0] || ''; diseasePart = parts.slice(1).join(' ');
    }
  }
  const cropKey = normalizeLabel(cropPart);
  const crop = CROP_DISPLAY[cropKey] || humanize(cropPart);
  const isHealthy = normalizeLabel(diseasePart) === 'healthy';
  const diseaseName = isHealthy ? 'Healthy' : (humanize(diseasePart) || 'Unknown');
  return { label: raw, crop, diseaseName, isHealthy, normalized: normalizeLabel(raw) };
}
// Match a raw label against seeded diseases (objects with modelLabel).
function matchDisease(label, diseases) {
  const target = normalizeLabel(label);
  if (!target) return null;
  return (diseases || []).find((d) => normalizeLabel(d.modelLabel) === target) || null;
}
module.exports = { normalizeLabel, parseLabel, matchDisease, humanize };
