# Citizen Science Portal Lab

**Author:** Ayomide Titus Alonge, Ibadan · **Status: Lab** · **All data synthetic/fictional** —
invented observers, records and locations. Nothing here is a real wildlife record, and no
real community, dataset or research output is claimed.

A community wildlife-reporting portal for Nigerian lowland-forest fauna, built to show the
part of citizen science that decides whether the data is usable: **identification consensus,
data-quality rules, and location protection for sensitive species.** Modelled on the
iNaturalist research-grade system, simplified and stated openly.

Zero dependencies: Node built-ins + vanilla HTML/CSS/JS, PWA-style (manifest + service
worker offline shell; API/export never cached). One shared domain core (`src/core.js`) runs
in the browser, the server and the tests — tested code is shipped code.

## Run it

```bash
cd ~/workspace/portfolio/labs/citizen-science-portal-lab
npm start          # → http://127.0.0.1:4194
npm test           # 29 tests
```

API: `/api/health` · `/api/observations` (public view — sensitive locations obscured) ·
`/api/leaderboard` · `/api/export.csv` (research-grade Darwin Core, synthetic)

## The problem

Nigeria's forests are under-recorded: professional survey effort is thin, but farmers,
hunters, rangers, students and birders see wildlife daily. Citizen-science platforms turn
those sightings into research data — but only if three failure modes are engineered out:

1. **Misidentification** — a confident wrong ID is worse than no ID.
2. **Unverifiable records** — no photo, no date or no location means nobody can check it.
3. **Location leakage** — publishing the exact GPS point of a pangolin or a grey-parrot
   roost is a poaching map. This is the failure with real-world harm.

## How it works

**Observation submission** — species picker (12 Nigerian forest taxa, scientific names,
sensitive taxa marked), photo-evidence placeholder, GPS or manual location, date, count,
behaviour, captive/cultivated declaration. Validation rejects future dates, half-given
coordinates, unknown species and non-positive counts with named errors.

**Identification help** — a trait-based key (group / size / pattern / nocturnal) ranks
candidate species by matched traits. It narrows the shortlist for a human to compare; it
does not identify the animal, and says so.

**Community ID + expert verification** — other observers suggest identifications (you cannot
second your own; one ID per person, withdrawable). Consensus is computed over all
identifications including the observer's.

**Research Grade criteria (stated in the UI, enforced in code):**

| Rule | Why |
|---|---|
| Verifiable: photo evidence + date + location | A record nobody can re-examine is an anecdote |
| Wild: not captive/cultivated | A pet royal python is not a distribution record |
| > 2/3 of identifications agree on one species, ≥ 2 identifications — **or** expert verification | Community consensus with a real threshold: 2/3 exactly is *not* enough |

Verifiable + wild but not yet agreed = **Needs ID**. Captive or unverifiable = **Casual** —
kept for learning and engagement, never exported as research data. Experts cannot verify
captive or unverifiable records into research grade; the workflow throws rather than
silently allowing it.

**Data-quality flags** — `captive_or_cultivated`, `missing_evidence`, `missing_location`,
`missing_date`, `future_date`, `no_identification`, `invalid_count`, each with a
human-readable reason shown on the record.

**Sensitive-species protection** — white-bellied pangolin, forest elephant,
Nigeria–Cameroon chimpanzee and grey parrot are flagged sensitive. Their public view and
every export snap coordinates to a **0.1° grid cell (≈11 km)** with 15,000 m uncertainty;
non-sensitive exports generalise to 0.01° / 1,500 m. Tests scan the public view and the CSV
proving exact sensitive coordinates never appear. Exact coordinates exist only in the
internal record — in production they would sit behind role-based access for vetted
researchers, as on iNaturalist/GBIF.

**Leaderboard & badges** — ranked by research-grade records (quality first, not raw volume),
then observations; badges for first record, 10 observations, 5 research-grade, 8 species,
and 10 community identifications given — rewarding identifiers, not just observers, because
identification labour is what makes the dataset work.

**Darwin Core export** — research-grade records only, `HumanObservation`, with
`identificationVerificationStatus`, `informationWithheld` and `dataGeneralizations` filled
honestly, and the synthetic label in `datasetName`. Sample:
[`examples/research-grade-darwin-core-synthetic.csv`](examples/research-grade-darwin-core-synthetic.csv)
(4 of the 8 seeded records qualify; the captive python, the photo-less parrot flock and the
2/3-agreement monkey troop are correctly excluded).

## Community design notes

- **Quality-weighted gamification:** ranking by research-grade records discourages
  volume-spam of unidentifiable photos.
- **Casual is not deletion:** beginners' records stay visible with the reason they don't
  qualify — that feedback loop is how observers improve.
- **Unknown is a valid submission:** an unidentified record can reach research grade purely
  on community IDs, lowering the barrier for first-time reporters.
- **Identifiers are first-class:** badges and leaderboard columns credit ID labour.

## Tests — 29 passed, 0 failed (`npm test`)

Research-grade rules incl. the exact 2/3 boundary (fails) vs 3/4 (passes), single-ID and
unknown-species paths, captive/missing-evidence exclusion, quality flags, validation errors,
workflow state machine (self-seconding rejected, duplicate ID rejected, withdraw/re-ID,
expert limits, immutability), sensitive fuzzing with leak scans of public view + CSV,
trait-key ranking, leaderboard ordering/badges, Darwin Core shape and exclusions, zero
external URLs, synthetic labelling.

## Limitations (honest)

- Synthetic seed data (8 records) demonstrates mechanics, not community behaviour or ID accuracy.
- Photo evidence is a boolean placeholder — no image upload, EXIF parsing, or computer-vision suggestions.
- Consensus is a flat >2/3 rule; iNaturalist's full community-taxon algorithm (taxonomic
  tree, ancestor/descendant weighting) is not reproduced.
- No accounts, auth, persistence or moderation; state resets on restart. Expert status is a
  typed name, not a credential.
- Species list is 12 illustrative taxa, not a Nigerian checklist; trait key is a scored
  shortlist, not a dichotomous key.
- Fuzzing grid is fixed; production systems also need embargo options and per-taxon policy
  review with local experts.

## Production next steps

Accounts + roles (observer / identifier / expert / moderator) with an audit trail; photo
upload with EXIF date/GPS extraction and image-based ID suggestions as a *suggestion only*;
Postgres + PostGIS with exact coordinates in a restricted table; GBIF IPT publishing of
research-grade records; offline-first field capture with queued sync (see the Field Data
Collection App lab); Hausa/Yoruba/Igbo/Pidgin localisation; safeguarding and
sensitive-species policy reviewed with Nigerian conservation partners before any real launch.

## Interview talking points

- Why >2/3 and not a simple majority — and why exactly 2/3 fails.
- Why captive and unverifiable records are kept but fenced off from exports.
- Location obscuring as a safety feature: grid choice, uncertainty values, and why the
  *export* must be fuzzed, not just the map.
- Gamification that rewards data quality and identification labour over raw counts.
- Darwin Core as the interoperability contract with GBIF and research users.

*Lab piece in Ayomide Titus Alonge's portfolio. Synthetic data throughout; no real records,
people, locations or results are claimed.*
