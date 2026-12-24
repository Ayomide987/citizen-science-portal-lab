'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const core = require('../src/core');
const NOW = new Date('2026-12-23T00:00:00Z');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok - ' + name); }
  catch (e) { failed++; console.log('FAIL - ' + name + ': ' + e.message); }
}
const mk = (o) => core.createObservation({ observer:'Obs (fictional)', speciesId:'bushbuck', photo:true,
  lat:7.4312, lng:3.9184, date:'2026-11-02', count:1, behaviour:'feeding', ...o }, NOW);

/* seed + grading */
test('seed data is labelled synthetic and grades 4 research / 2 needs_id / 2 casual', () => {
  const seed = core.seedObservations();
  assert.strictEqual(seed.length, 8);
  assert.ok(seed.every(o => o.synthetic === 'SYNTHETIC_FICTIONAL'));
  const g = seed.map(o => core.evaluate(o, NOW).grade);
  assert.strictEqual(g.filter(x => x === 'research').length, 4);
  assert.strictEqual(g.filter(x => x === 'needs_id').length, 2);
  assert.strictEqual(g.filter(x => x === 'casual').length, 2);
});
test('single identification is needs_id (needs at least 2)', () => {
  const ev = core.evaluate(mk({}), NOW);
  assert.strictEqual(ev.grade, 'needs_id'); assert.match(ev.reasons.join(' '), /at least 2/);
});
test('two agreeing identifications reach research grade', () => {
  const obs = core.suggestId(mk({}), 'Other (fictional)', 'bushbuck');
  assert.strictEqual(core.evaluate(obs, NOW).grade, 'research');
});
test('2/3 agreement is NOT research grade (rule is > 2/3)', () => {
  let obs = core.suggestId(mk({ speciesId:'mona-monkey' }), 'A (fictional)', 'mona-monkey');
  obs = core.suggestId(obs, 'B (fictional)', 'bushbuck');
  const ev = core.evaluate(obs, NOW);
  assert.strictEqual(ev.consensus.fraction, 2/3); assert.strictEqual(ev.grade, 'needs_id');
});
test('3/4 agreement is research grade', () => {
  let obs = mk({});
  obs = core.suggestId(obs, 'A (fictional)', 'bushbuck');
  obs = core.suggestId(obs, 'B (fictional)', 'bushbuck');
  obs = core.suggestId(obs, 'C (fictional)', 'mona-monkey');
  assert.strictEqual(core.evaluate(obs, NOW).grade, 'research');
});
test('unknown observation can reach research grade on community IDs alone', () => {
  let obs = mk({ speciesId:null });
  obs = core.suggestId(obs, 'A (fictional)', 'black-casqued-hornbill');
  obs = core.suggestId(obs, 'B (fictional)', 'black-casqued-hornbill');
  const ev = core.evaluate(obs, NOW);
  assert.strictEqual(ev.grade, 'research'); assert.strictEqual(ev.taxonId, 'black-casqued-hornbill');
});

/* quality flags */
test('captive record is casual even with full agreement', () => {
  const obs = core.suggestId(mk({ captive:true }), 'A (fictional)', 'bushbuck');
  const ev = core.evaluate(obs, NOW);
  assert.strictEqual(ev.grade, 'casual'); assert.ok(ev.flags.includes('captive_or_cultivated'));
});
test('missing evidence is flagged and casual', () => {
  const obs = core.suggestId(mk({ photo:false }), 'A (fictional)', 'bushbuck');
  const ev = core.evaluate(obs, NOW);
  assert.strictEqual(ev.grade, 'casual'); assert.ok(ev.flags.includes('missing_evidence'));
});
test('missing location/date flags; unverifiable', () => {
  const obs = mk({ lat:null, lng:null, date:null });
  const flags = core.qualityFlags(obs, NOW);
  assert.ok(flags.includes('missing_location') && flags.includes('missing_date'));
  assert.strictEqual(core.isVerifiable(obs, NOW), false);
});
test('future date is flagged', () => {
  const obs = { ...mk({}), date:'2027-01-01' };
  assert.ok(core.qualityFlags(obs, NOW).includes('future_date'));
});
test('validation rejects bad input with named errors', () => {
  assert.throws(() => core.createObservation({ observer:'', lat:91, lng:3, count:0 }, NOW), /observer is required/);
  assert.throws(() => mk({ speciesId:'dragon' }), /unknown speciesId/);
  assert.throws(() => mk({ lat:7.4, lng:null }), /together/);
  assert.throws(() => mk({ date:'2027-06-01' }), /future/);
});

/* workflow state machine */
test('observer cannot second their own identification', () => {
  assert.throws(() => core.suggestId(mk({}), 'Obs (fictional)', 'bushbuck'), /own identification/);
});
test('duplicate identification by same user is rejected; withdraw then re-ID works', () => {
  let obs = core.suggestId(mk({}), 'A (fictional)', 'mona-monkey');
  assert.throws(() => core.suggestId(obs, 'A (fictional)', 'bushbuck'), /already identified/);
  obs = core.withdrawId(obs, 'A (fictional)');
  obs = core.suggestId(obs, 'A (fictional)', 'bushbuck');
  assert.strictEqual(core.evaluate(obs, NOW).grade, 'research');
});
test('withdrawing a non-existent ID throws', () => {
  assert.throws(() => core.withdrawId(mk({}), 'Nobody'), /no identification/);
});
test('expert verification promotes a verifiable wild record', () => {
  const obs = core.expertVerify(mk({}), 'Dr X (fictional)', 'bushbuck', NOW);
  const ev = core.evaluate(obs, NOW);
  assert.strictEqual(ev.grade, 'research'); assert.strictEqual(ev.taxonId, 'bushbuck');
});
test('expert cannot verify captive or unverifiable records', () => {
  assert.throws(() => core.expertVerify(mk({ captive:true }), 'Dr X', 'bushbuck', NOW), /captive/);
  assert.throws(() => core.expertVerify(mk({ photo:false }), 'Dr X', 'bushbuck', NOW), /unverifiable/);
});
test('workflow actions do not mutate the original observation', () => {
  const obs = mk({}); const next = core.suggestId(obs, 'A (fictional)', 'bushbuck');
  assert.strictEqual(obs.suggestions.length, 0); assert.strictEqual(next.suggestions.length, 1);
});

/* fuzzing */
test('sensitive species public view is obscured to 0.1° grid, exact coords absent', () => {
  let obs = mk({ speciesId:'white-bellied-pangolin', lat:6.9021, lng:4.1103 });
  obs = core.suggestId(obs, 'A (fictional)', 'white-bellied-pangolin');
  const v = core.publicView(obs, NOW);
  assert.strictEqual(v.location.obscured, true);
  assert.strictEqual(v.location.uncertaintyMeters, 15000);
  assert.ok(!JSON.stringify(v).includes('6.9021') && !JSON.stringify(v).includes('4.1103'));
  assert.ok(Math.abs(v.location.lat - 6.9021) <= 0.05 && Math.abs(v.location.lng - 4.1103) <= 0.05);
});
test('non-sensitive public view keeps open location', () => {
  const v = core.publicView(mk({}), NOW);
  assert.strictEqual(v.location.obscured, false);
  assert.strictEqual(v.location.lat, 7.4312);
});
test('fuzz snaps to grid-cell centre deterministically', () => {
  assert.deepStrictEqual(core.fuzz(6.9021, 4.1103, 0.1), { lat:6.95, lng:4.15 });
  assert.deepStrictEqual(core.fuzz(7.4312, 3.9184, 0.01), { lat:7.435, lng:3.915 });
});

/* trait key */
test('trait key ranks the matching species first', () => {
  const r = core.identifyByTraits({ group:'mammal', pattern:'scales', nocturnal:true });
  assert.strictEqual(r[0].speciesId, 'white-bellied-pangolin'); assert.strictEqual(r[0].score, 3);
});
test('trait key with no answers returns all species unscored', () => {
  const r = core.identifyByTraits({});
  assert.strictEqual(r.length, core.SPECIES.length); assert.ok(r.every(x => x.max === 0));
});

/* leaderboard */
test('leaderboard ranks by research-grade then observations, badges awarded', () => {
  const board = core.leaderboard(core.seedObservations(), NOW);
  assert.ok(board.length >= 3);
  for (let i = 1; i < board.length; i++)
    assert.ok(board[i-1].research >= board[i].research);
  assert.ok(board.filter(r => r.observations >= 1).every(r => r.badges.includes('First record')));
  assert.ok(board.some(r => r.observations === 0 && r.identifications >= 1)); // identifier-only expert
  assert.ok(board.some(r => r.identifications >= 2));
});

/* Darwin Core export */
test('export contains research-grade rows only, with DwC columns', () => {
  const rows = core.darwinCoreRows(core.seedObservations(), NOW);
  assert.strictEqual(rows.length, 4);
  assert.ok(rows.every(r => r.basisOfRecord === 'HumanObservation'));
  assert.ok(rows.every(r => r.datasetName.includes('SYNTHETIC_FICTIONAL')));
  const csv = core.darwinCoreCsv(core.seedObservations(), NOW);
  assert.strictEqual(csv.trim().split('\n').length, 5);
  assert.strictEqual(csv.split('\n')[0], core.DWC_COLUMNS.join(','));
});
test('export fuzzes sensitive coordinates and withholds exact location', () => {
  const rows = core.darwinCoreRows(core.seedObservations(), NOW);
  const pangolin = rows.find(r => r.scientificName === 'Phataginus tricuspis');
  assert.ok(pangolin);
  assert.strictEqual(pangolin.coordinateUncertaintyInMeters, 15000);
  assert.match(pangolin.informationWithheld, /sensitive/);
  const csv = core.darwinCoreCsv(core.seedObservations(), NOW);
  assert.ok(!csv.includes('6.9021') && !csv.includes('4.1103'), 'exact sensitive coords leaked into CSV');
});
test('export generalises non-sensitive coordinates to 0.01°', () => {
  const rows = core.darwinCoreRows(core.seedObservations(), NOW);
  const bushbuck = rows.find(r => r.scientificName === 'Tragelaphus scriptus');
  assert.strictEqual(bushbuck.decimalLatitude, 7.435);
  assert.strictEqual(bushbuck.coordinateUncertaintyInMeters, 1500);
});
test('no casual/needs-id taxa leak into export via captive or missing-evidence rows', () => {
  const rows = core.darwinCoreRows(core.seedObservations(), NOW);
  assert.ok(!rows.some(r => r.scientificName === 'Python regius'));   // captive
  assert.ok(!rows.some(r => r.scientificName === 'Psittacus erithacus')); // no evidence
  assert.ok(!rows.some(r => r.scientificName === 'Cercopithecus mona'));  // 2/3 only
});

/* UI honesty */
test('no external URLs in UI files (zero dependencies)', () => {
  for (const f of ['public/index.html','public/app.js','public/styles.css','public/sw.js']) {
    const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/https?:\/\//.test(s), f + ' contains an external URL');
  }
});
test('synthetic labelling present in page and core', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8');
  assert.match(html, /synthetic/i); assert.match(html, /Research Grade/);
});

console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
