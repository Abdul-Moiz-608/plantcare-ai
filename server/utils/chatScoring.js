// Pure DB-retrieval scoring for the chatbot (unit-tested without a DB).
const STOP = new Set(('a an the is are was were what how why when where which who do does did can could should i my me we our you your it its this that these those of on in at to for with and or not no yes please tell about treat treatment cure control manage management help leaf leaves plant plants disease diseases symptom symptoms').split(' '));
function tokenize(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}
// disease: {name, crop:{name}|cropName, description, causes, symptoms:[{symptom}], treatments:[{description}]}
function scoreDisease(query, disease) {
  const tokens = [...new Set(tokenize(query))];
  if (!tokens.length || !disease) return 0;
  const cropName = (disease.crop && disease.crop.name) || disease.cropName || '';
  const cropText = cropName.toLowerCase();
  const nameText = (disease.name || '').toLowerCase();
  const symptomText = (disease.symptoms || []).map((s) => s.symptom || s).join(' ').toLowerCase();
  const bodyText = `${disease.description || ''} ${disease.causes || ''} ${(disease.treatments || []).map((t) => t.description || '').join(' ')}`.toLowerCase();
  let score = 0;
  let bodyScore = 0;
  for (const t of tokens) {
    // Crop name alone must not trigger a disease answer (e.g. a general
    // watering question about tomato), so it scores less than disease terms.
    if (nameText.includes(t)) score += 5;
    else if (cropText.includes(t)) score += 2;
    if (symptomText.includes(t)) score += 3;
    else if (bodyText.includes(t)) bodyScore += 1;
  }
  score += Math.min(bodyScore, 2);
  const q = String(query || '').toLowerCase();
  if (disease.name && disease.name !== 'Healthy' && q.includes(disease.name.toLowerCase())) score += 10;
  const firstDiseaseWord = disease.name ? disease.name.toLowerCase().split(' ')[0] : '';
  if (cropName && q.includes(cropName.toLowerCase().replace(/\s*\(.*\)/, '')) && firstDiseaseWord && !cropText.includes(firstDiseaseWord) && q.includes(firstDiseaseWord)) score += 5;
  return score;
}
function rankDiseases(query, diseases, limit = 3) {
  return (diseases || []).map((d) => ({ disease: d, score: scoreDisease(query, d) }))
    .filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}
const SUFFICIENT_SCORE = 8;
module.exports = { tokenize, scoreDisease, rankDiseases, SUFFICIENT_SCORE };
