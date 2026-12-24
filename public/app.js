'use strict';
/* UI wiring only — all rules live in core.js (shared with tests). Synthetic data. */
const C = window.CitizenCore;
let observations = C.seedObservations();
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const gradeLabel = { research:'Research Grade', needs_id:'Needs ID', casual:'Casual' };

function render() {
  const views = observations.map(o => C.publicView(o));
  const counts = { research:0, needs_id:0, casual:0 };
  views.forEach(v => counts[v.grade]++);
  $('#summary').innerHTML =
    `<span>${views.length} observations (synthetic)</span><span>✅ ${counts.research} research grade</span>` +
    `<span>🔎 ${counts.needs_id} needs ID</span><span>◻ ${counts.casual} casual</span>`;
  $('#observations').innerHTML = views.map(v => `
    <article class="card">
      <span class="pill ${v.grade}">${gradeLabel[v.grade]}</span>
      <h3>${esc(v.taxon)}</h3>
      <div class="sci">${esc(v.scientificName || 'not yet identified')}</div>
      <p>📷 ${v.photo ? 'photo evidence (placeholder)' : 'no photo'} · ${esc(v.date || 'no date')} ·
         count ${v.count} · ${esc(v.behaviour)}${v.captive ? ' · captive' : ''}<br>
         by ${esc(v.observer)} · IDs agree ${v.consensus.agree}/${v.consensus.total}</p>
      <p>${v.location ? `📍 ${v.location.lat}, ${v.location.lng}${v.location.obscured ? ' (obscured — sensitive species)' : ''}` : '📍 no location'}</p>
      ${v.flags.length ? `<p class="flags">⚠ ${v.flags.map(esc).join(', ')}</p>` : ''}
      ${v.reasons.length ? `<p class="reasons">${v.reasons.map(esc).join('; ')}</p>` : ''}
    </article>`).join('');
  const board = C.leaderboard(observations);
  $('#leaderboard').innerHTML = '<table><thead><tr><th>Observer</th><th>Observations</th><th>Research-grade</th><th>Species</th><th>IDs given</th><th>Badges</th></tr></thead><tbody>' +
    board.map(r => `<tr><td>${esc(r.observer)}</td><td>${r.observations}</td><td>${r.research}</td><td>${r.species}</td><td>${r.identifications}</td><td>${r.badges.map(esc).join(', ') || '—'}</td></tr>`).join('') +
    '</tbody></table>';
}

$('#species-select').innerHTML = '<option value="">Unknown — help me identify</option>' +
  C.SPECIES.map(s => `<option value="${s.id}">${esc(s.common)} (${esc(s.scientific)})${s.sensitive ? ' — sensitive' : ''}</option>`).join('');
$('#behaviour-select').innerHTML = C.BEHAVIOURS.map(b => `<option>${b}</option>`).join('');
document.querySelector('input[name=date]').value = new Date().toISOString().slice(0,10);

$('#submit-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const obs = C.createObservation({
      observer: f.get('observer'), speciesId: f.get('speciesId') || null,
      count: Number(f.get('count')), behaviour: f.get('behaviour'), date: f.get('date'),
      lat: f.get('lat') === '' ? null : Number(f.get('lat')),
      lng: f.get('lng') === '' ? null : Number(f.get('lng')),
      locationSource: 'manual', photo: !!f.get('photo'), captive: !!f.get('captive'),
    });
    observations = [obs, ...observations];
    $('#form-msg').textContent = 'Added as ' + gradeLabel[C.evaluate(obs).grade] +
      ' — it needs community identifications to reach Research Grade.';
    render();
  } catch (err) { $('#form-msg').textContent = err.message; }
});

$('#key-form').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const traits = { group: f.get('group') || undefined, size: f.get('size') || undefined,
    pattern: f.get('pattern') || undefined,
    nocturnal: f.get('nocturnal') === '' ? undefined : f.get('nocturnal') === 'true' };
  const ranked = C.identifyByTraits(traits).slice(0, 5);
  $('#key-results').innerHTML = ranked.map(r =>
    `<li><strong>${esc(r.common)}</strong> — matched ${r.score}/${r.max} traits (${r.matched.map(esc).join(', ') || 'none'})</li>`).join('')
    || '<li>No candidates — try fewer traits.</li>';
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
