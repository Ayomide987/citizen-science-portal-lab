'use strict';
/* Citizen Science Portal Lab — shared domain core (browser + Node).
   All observations are SYNTHETIC / fictional. No real records, people or locations. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CitizenCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  const SYNTHETIC = 'SYNTHETIC_FICTIONAL';

  // Nigerian lowland-forest fauna. `sensitive` = poaching/trade-sensitive taxa whose
  // precise locations are never shown publicly or exported.
  const SPECIES = [
    { id:'white-bellied-pangolin', common:'White-bellied pangolin', scientific:'Phataginus tricuspis', group:'mammal', size:'medium', nocturnal:true, pattern:'scales', sensitive:true, note:'Heavily trafficked; location always obscured.' },
    { id:'forest-elephant', common:'African forest elephant', scientific:'Loxodonta cyclotis', group:'mammal', size:'large', nocturnal:false, pattern:'plain', sensitive:true, note:'Ivory poaching risk; location always obscured.' },
    { id:'nigeria-cameroon-chimpanzee', common:'Nigeria–Cameroon chimpanzee', scientific:'Pan troglodytes ellioti', group:'mammal', size:'large', nocturnal:false, pattern:'plain', sensitive:true, note:'Endangered subspecies; location always obscured.' },
    { id:'grey-parrot', common:'Grey parrot', scientific:'Psittacus erithacus', group:'bird', size:'medium', nocturnal:false, pattern:'plain', sensitive:true, note:'Wild-caught pet trade; roost sites obscured.' },
    { id:'bushbuck', common:'Bushbuck', scientific:'Tragelaphus scriptus', group:'mammal', size:'medium', nocturnal:false, pattern:'spotted', sensitive:false },
    { id:'maxwells-duiker', common:"Maxwell's duiker", scientific:'Philantomba maxwellii', group:'mammal', size:'small', nocturnal:false, pattern:'plain', sensitive:false },
    { id:'mona-monkey', common:'Mona monkey', scientific:'Cercopithecus mona', group:'mammal', size:'medium', nocturnal:false, pattern:'spotted', sensitive:false },
    { id:'african-civet', common:'African civet', scientific:'Civettictis civetta', group:'mammal', size:'medium', nocturnal:true, pattern:'spotted', sensitive:false },
    { id:'red-river-hog', common:'Red river hog', scientific:'Potamochoerus porcus', group:'mammal', size:'large', nocturnal:true, pattern:'plain', sensitive:false },
    { id:'black-casqued-hornbill', common:'Black-casqued hornbill', scientific:'Ceratogymna atrata', group:'bird', size:'large', nocturnal:false, pattern:'plain', sensitive:false },
    { id:'dwarf-crocodile', common:'West African dwarf crocodile', scientific:'Osteolaemus tetraspis', group:'reptile', size:'medium', nocturnal:true, pattern:'scales', sensitive:false },
    { id:'royal-python', common:'Royal python', scientific:'Python regius', group:'reptile', size:'medium', nocturnal:true, pattern:'spotted', sensitive:false },
  ];
  const speciesById = id => SPECIES.find(s => s.id === id) || null;

  const BEHAVIOURS = ['feeding','moving','resting','calling','nesting','hunting','unknown'];

  /* ---------- trait-based identification key ---------- */
  // Simple scored key: each answered trait that matches adds a point. It narrows
  // candidates for a human to compare; it does not identify the animal.
  function identifyByTraits(traits) {
    const answers = ['group','size','pattern'].filter(k => traits && traits[k]);
    const useNocturnal = traits && typeof traits.nocturnal === 'boolean';
    return SPECIES.map(sp => {
      let score = 0, max = 0; const matched = [];
      for (const k of answers) { max++; if (sp[k] === traits[k]) { score++; matched.push(k); } }
      if (useNocturnal) { max++; if (sp.nocturnal === traits.nocturnal) { score++; matched.push('nocturnal'); } }
      return { speciesId: sp.id, common: sp.common, score, max, matched };
    }).filter(r => r.max === 0 || r.score > 0)
      .sort((a,b) => b.score - a.score || a.common.localeCompare(b.common));
  }

  /* ---------- observation creation & validation ---------- */
  let seq = 0;
  function createObservation(input, now) {
    const errors = validateObservation(input, now);
    if (errors.length) { const e = new Error('Invalid observation: ' + errors.join('; ')); e.errors = errors; throw e; }
    return {
      id: input.id || ('OBS-' + String(++seq).padStart(4,'0')),
      observer: input.observer.trim(),
      speciesId: input.speciesId || null,          // observer's proposed ID (may be null = unknown)
      suggestions: [],                              // community IDs: {user, speciesId, expert}
      expertVerifiedBy: null,
      photo: !!input.photo,                         // evidence placeholder in this lab
      lat: input.lat != null ? Number(input.lat) : null,
      lng: input.lng != null ? Number(input.lng) : null,
      locationSource: input.locationSource || (input.lat != null ? 'gps' : 'none'),
      date: input.date || null,
      count: input.count != null ? Number(input.count) : 1,
      behaviour: BEHAVIOURS.includes(input.behaviour) ? input.behaviour : 'unknown',
      captive: !!input.captive,
      synthetic: SYNTHETIC,
    };
  }
  function validateObservation(input, now) {
    const errors = [];
    if (!input || !input.observer || !String(input.observer).trim()) errors.push('observer is required');
    if (input && input.speciesId && !speciesById(input.speciesId)) errors.push('unknown speciesId');
    if (input && input.lat != null && !(Number(input.lat) >= -90 && Number(input.lat) <= 90)) errors.push('lat out of range');
    if (input && input.lng != null && !(Number(input.lng) >= -180 && Number(input.lng) <= 180)) errors.push('lng out of range');
    if (input && (input.lat == null) !== (input.lng == null)) errors.push('lat and lng must be given together');
    if (input && input.count != null && !(Number.isInteger(Number(input.count)) && Number(input.count) >= 1)) errors.push('count must be a positive integer');
    if (input && input.date) {
      const d = new Date(input.date);
      if (isNaN(d)) errors.push('date is not a valid date');
      else if (d > (now || new Date())) errors.push('date is in the future');
    }
    return errors;
  }

  /* ---------- data-quality flags ---------- */
  function qualityFlags(obs, now) {
    const flags = [];
    if (obs.captive) flags.push('captive_or_cultivated');
    if (!obs.photo) flags.push('missing_evidence');
    if (obs.lat == null || obs.lng == null) flags.push('missing_location');
    if (!obs.date) flags.push('missing_date');
    else if (new Date(obs.date) > (now || new Date())) flags.push('future_date');
    if (!obs.speciesId && !(obs.suggestions || []).length) flags.push('no_identification');
    if (!(obs.count >= 1)) flags.push('invalid_count');
    return flags;
  }
  // "Verifiable" in the iNaturalist sense: evidence + date + location.
  const isVerifiable = (obs, now) => {
    const f = qualityFlags(obs, now);
    return !f.includes('missing_evidence') && !f.includes('missing_location') &&
           !f.includes('missing_date') && !f.includes('future_date');
  };

  /* ---------- community identification & research grade ----------
     Criteria (stated in UI/README, modelled on iNaturalist):
     Research Grade requires ALL of:
       1. verifiable (photo evidence, date, location)
       2. wild (not captive/cultivated)
       3. a species-level community taxon: > 2/3 of all identifications agree
          on one species, with at least 2 identifications in total
          — OR an expert verification of that species.
     Anything verifiable+wild but not yet agreed = Needs ID.
     Captive or unverifiable = Casual (kept, but never exported as research data). */
  function identifications(obs) {
    const ids = [];
    if (obs.speciesId) ids.push({ user: obs.observer, speciesId: obs.speciesId, expert: false, initial: true });
    for (const s of obs.suggestions || []) ids.push({ user: s.user, speciesId: s.speciesId, expert: !!s.expert });
    return ids;
  }
  function consensus(obs) {
    const ids = identifications(obs);
    if (!ids.length) return { speciesId: null, agree: 0, total: 0, fraction: 0 };
    const tally = {};
    for (const i of ids) tally[i.speciesId] = (tally[i.speciesId] || 0) + 1;
    let best = null, agree = 0;
    for (const [sp, n] of Object.entries(tally)) if (n > agree) { best = sp; agree = n; }
    return { speciesId: best, agree, total: ids.length, fraction: agree / ids.length };
  }
  function evaluate(obs, now) {
    const flags = qualityFlags(obs, now);
    const c = consensus(obs);
    const reasons = [];
    const verifiable = isVerifiable(obs, now);
    if (!verifiable) reasons.push('not verifiable: ' + flags.filter(f => f.startsWith('missing') || f === 'future_date').join(', '));
    if (obs.captive) reasons.push('captive/cultivated — excluded from research data');
    const communityAgreed = c.total >= 2 && c.fraction > 2/3;
    if (!communityAgreed && !obs.expertVerifiedBy)
      reasons.push(c.total < 2 ? 'needs at least 2 identifications' : 'community agreement ' + c.agree + '/' + c.total + ' is not > 2/3');
    let grade;
    if (!verifiable || obs.captive) grade = 'casual';
    else if (communityAgreed || obs.expertVerifiedBy) grade = 'research';
    else grade = 'needs_id';
    return { grade, consensus: c, flags, verifiable, reasons,
             taxonId: grade === 'research' ? (obs.expertVerifiedBy && obs.expertSpeciesId ? obs.expertSpeciesId : c.speciesId) : c.speciesId };
  }

  /* ---------- verification workflow (state machine) ----------
     Actions mutate a copy and return it; illegal actions throw. */
  function suggestId(obs, user, speciesId, opts) {
    opts = opts || {};
    if (!user || !String(user).trim()) throw new Error('suggestId: user is required');
    if (!speciesById(speciesId)) throw new Error('suggestId: unknown species');
    if (user === obs.observer && !opts.allowSelf) throw new Error('observer cannot second their own identification');
    if ((obs.suggestions || []).some(s => s.user === user)) throw new Error('user has already identified this observation; withdraw first');
    const next = clone(obs);
    next.suggestions.push({ user, speciesId, expert: !!opts.expert });
    return next;
  }
  function withdrawId(obs, user) {
    if (!(obs.suggestions || []).some(s => s.user === user)) throw new Error('no identification by that user to withdraw');
    const next = clone(obs);
    next.suggestions = next.suggestions.filter(s => s.user !== user);
    return next;
  }
  function expertVerify(obs, expert, speciesId, now) {
    if (!expert || !String(expert).trim()) throw new Error('expertVerify: expert name is required');
    if (!speciesById(speciesId)) throw new Error('expertVerify: unknown species');
    if (obs.captive) throw new Error('captive records cannot be expert-verified into research grade');
    if (!isVerifiable(obs, now)) throw new Error('unverifiable records (missing evidence/date/location) cannot be expert-verified');
    const next = clone(obs);
    next.expertVerifiedBy = expert; next.expertSpeciesId = speciesId;
    return next;
  }
  function setCaptive(obs, captive) { const n = clone(obs); n.captive = !!captive; return n; }
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- sensitive-species location fuzzing ----------
     Public view + exports: sensitive taxa are snapped to a 0.1° grid cell
     (≈11 km) with 15,000 m uncertainty; others to 0.01° / 1,500 m in exports.
     Exact coordinates never leave through publicView() or the CSV. */
  function fuzz(lat, lng, grid) {
    const snap = v => Math.round((Math.floor(v / grid) * grid + grid / 2) * 1e6) / 1e6;
    return { lat: snap(lat), lng: snap(lng) };
  }
  function publicView(obs, now) {
    const ev = evaluate(obs, now);
    const sp = speciesById(ev.taxonId || obs.speciesId);
    const sensitive = !!(sp && sp.sensitive);
    let location = null;
    if (obs.lat != null) {
      const f = sensitive ? fuzz(obs.lat, obs.lng, 0.1) : { lat: obs.lat, lng: obs.lng };
      location = { lat: f.lat, lng: f.lng, obscured: sensitive,
                   uncertaintyMeters: sensitive ? 15000 : 100,
                   note: sensitive ? 'Sensitive species — location obscured to a 0.1° grid cell' : 'Open location' };
    }
    return { id: obs.id, observer: obs.observer, taxon: sp ? sp.common : 'Unknown',
             scientificName: sp ? sp.scientific : null, grade: ev.grade, flags: ev.flags,
             reasons: ev.reasons, consensus: ev.consensus, date: obs.date, count: obs.count,
             behaviour: obs.behaviour, captive: obs.captive, photo: obs.photo,
             location, synthetic: SYNTHETIC };
  }

  /* ---------- leaderboard & badges ---------- */
  const BADGES = [
    { id:'first-record', label:'First record', test: s => s.observations >= 1 },
    { id:'ten-records', label:'10 observations', test: s => s.observations >= 10 },
    { id:'research-contributor', label:'Research contributor (5 research-grade)', test: s => s.research >= 5 },
    { id:'species-explorer', label:'Species explorer (8 species)', test: s => s.species >= 8 },
    { id:'identifier', label:'Identifier (10 community IDs)', test: s => s.identifications >= 10 },
  ];
  function leaderboard(observations, now) {
    const by = {};
    const ensure = u => by[u] || (by[u] = { observer: u, observations: 0, research: 0, speciesSet: new Set(), identifications: 0 });
    for (const obs of observations) {
      const s = ensure(obs.observer); s.observations++;
      const ev = evaluate(obs, now);
      if (ev.grade === 'research') { s.research++; if (ev.taxonId) s.speciesSet.add(ev.taxonId); }
      for (const sug of obs.suggestions || []) ensure(sug.user).identifications++;
    }
    return Object.values(by).map(s => {
      const stats = { observer: s.observer, observations: s.observations, research: s.research,
                      species: s.speciesSet.size, identifications: s.identifications };
      stats.badges = BADGES.filter(b => b.test(stats)).map(b => b.label);
      return stats;
    }).sort((a,b) => b.research - a.research || b.observations - a.observations || a.observer.localeCompare(b.observer));
  }

  /* ---------- Darwin Core export (research-grade only) ---------- */
  const DWC_COLUMNS = ['occurrenceID','basisOfRecord','scientificName','vernacularName','eventDate',
    'decimalLatitude','decimalLongitude','coordinateUncertaintyInMeters','individualCount','behavior',
    'recordedBy','identifiedBy','identificationVerificationStatus','informationWithheld','dataGeneralizations','datasetName'];
  const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g,'""') + '"' : s; };
  function darwinCoreRows(observations, now) {
    const rows = [];
    for (const obs of observations) {
      const ev = evaluate(obs, now);
      if (ev.grade !== 'research') continue;
      const sp = speciesById(ev.taxonId);
      const f = sp.sensitive ? fuzz(obs.lat, obs.lng, 0.1) : fuzz(obs.lat, obs.lng, 0.01);
      rows.push({
        occurrenceID: 'citizen-science-portal-lab:' + obs.id,
        basisOfRecord: 'HumanObservation',
        scientificName: sp.scientific, vernacularName: sp.common,
        eventDate: obs.date, decimalLatitude: f.lat, decimalLongitude: f.lng,
        coordinateUncertaintyInMeters: sp.sensitive ? 15000 : 1500,
        individualCount: obs.count, behavior: obs.behaviour,
        recordedBy: obs.observer,
        identifiedBy: identifications(obs).filter(i => i.speciesId === ev.taxonId).map(i => i.user).join(' | '),
        identificationVerificationStatus: obs.expertVerifiedBy ? 'expert verified' : 'community consensus >2/3',
        informationWithheld: sp.sensitive ? 'Exact coordinates withheld: sensitive species' : '',
        dataGeneralizations: sp.sensitive ? 'Coordinates generalised to 0.1 degree grid' : 'Coordinates generalised to 0.01 degree grid',
        datasetName: 'Citizen Science Portal Lab — ' + SYNTHETIC,
      });
    }
    return rows;
  }
  function darwinCoreCsv(observations, now) {
    const rows = darwinCoreRows(observations, now);
    return [DWC_COLUMNS.join(',')].concat(rows.map(r => DWC_COLUMNS.map(c => csvCell(r[c])).join(','))).join('\n') + '\n';
  }

  /* ---------- synthetic seed data (fictional people, places, records) ---------- */
  function seedObservations() {
    const mk = (o, sugs, expert) => {
      let obs = createObservation(o, new Date('2026-12-23T00:00:00Z'));
      for (const [user, sp, isExpert] of sugs || []) obs = suggestId(obs, user, sp, { expert: !!isExpert });
      if (expert) obs = expertVerify(obs, expert[0], expert[1], new Date('2026-12-23T00:00:00Z'));
      return obs;
    };
    const base = { photo: true, locationSource: 'gps' };
    return [
      mk({ ...base, id:'OBS-0001', observer:'Adaeze (fictional)', speciesId:'bushbuck', lat:7.4312, lng:3.9184, date:'2026-11-02', count:2, behaviour:'feeding' },
         [['Tunde (fictional)','bushbuck'],['Funmi (fictional)','bushbuck']]),
      mk({ ...base, id:'OBS-0002', observer:'Tunde (fictional)', speciesId:'white-bellied-pangolin', lat:6.9021, lng:4.1103, date:'2026-11-14', count:1, behaviour:'moving' },
         [['Adaeze (fictional)','white-bellied-pangolin']]),
      mk({ ...base, id:'OBS-0003', observer:'Funmi (fictional)', speciesId:'mona-monkey', lat:7.5108, lng:3.8601, date:'2026-11-20', count:6, behaviour:'feeding' },
         [['Adaeze (fictional)','mona-monkey'],['Tunde (fictional)','bushbuck']]), // 2/3 is not > 2/3 → needs_id
      mk({ ...base, id:'OBS-0004', observer:'Adaeze (fictional)', speciesId:'african-civet', lat:7.4022, lng:3.9440, date:'2026-12-01', count:1, behaviour:'hunting' }, []),
      mk({ id:'OBS-0005', observer:'Tunde (fictional)', speciesId:'grey-parrot', photo:false, lat:6.9800, lng:4.0200, locationSource:'manual', date:'2026-12-03', count:14, behaviour:'calling' },
         [['Funmi (fictional)','grey-parrot']]), // missing evidence → casual
      mk({ ...base, id:'OBS-0006', observer:'Funmi (fictional)', speciesId:'royal-python', lat:7.3800, lng:3.9000, date:'2026-12-05', count:1, behaviour:'resting', captive:true },
         [['Adaeze (fictional)','royal-python']]), // captive → casual
      mk({ ...base, id:'OBS-0007', observer:'Tunde (fictional)', speciesId:'maxwells-duiker', lat:7.4600, lng:3.9700, date:'2026-12-08', count:1, behaviour:'moving' },
         [['Dr Bello (fictional expert)','maxwells-duiker',true]], ['Dr Bello (fictional expert)','maxwells-duiker']),
      mk({ ...base, id:'OBS-0008', observer:'Adaeze (fictional)', speciesId:null, lat:7.4200, lng:3.9300, date:'2026-12-10', count:3, behaviour:'calling' },
         [['Funmi (fictional)','black-casqued-hornbill'],['Tunde (fictional)','black-casqued-hornbill']]),
    ];
  }

  return { SYNTHETIC, SPECIES, BEHAVIOURS, BADGES, DWC_COLUMNS, speciesById, identifyByTraits,
           createObservation, validateObservation, qualityFlags, isVerifiable, identifications,
           consensus, evaluate, suggestId, withdrawId, expertVerify, setCaptive, fuzz,
           publicView, leaderboard, darwinCoreRows, darwinCoreCsv, seedObservations };
});
