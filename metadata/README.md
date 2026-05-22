# Astro Learn — MCQ Pack v0.1.0-draft (Sessions 1–4)

Curated multiple-choice questions for Sessions 1–4 of the astrology fundamentals course, authored against the session notes in this project. Designed to be imported by the Astro Learn backend per `IMPLEMENTATION_PLAN.md` §4.5 / §8.

## Files

| File | Purpose |
|------|---------|
| `_schema.json`              | JSON Schema (Draft-07) for each session file — feed this to the importer's validator |
| `metadata_drills_mcqs.json` | **163 questions** — pure rote-repetition drills: planet Sanskrit/English names, Vimshottari sequence & durations, 27 Nakshatras by position, before/after sequence, lords (forward and reverse), 9-position lordship pattern, sign placement. **Reuse continuously** to memorise the metadata. |
| `session_1_mcqs.json`       | 33 questions — Introduction (Karma, 3P, Purusharthas, Houses & Trines, Ashtakavarga, Karma flexibility) |
| `session_2_mcqs.json`       | 36 questions — Karma Theory (Sanchit/Prarabdh/Kriyaman/Aagami), Kundali styles, Nakshatra basics, charan math |
| `session_3_mcqs.json`       | 25 questions — Tri-pod of astrology, Rahu/Ketu definition, Nakshatra distribution patterns, classical stories |
| `session_4_mcqs.json`       | 53 questions — Nakshatra shortcut method, Dand-Mool, Navamsha/Dashmansh, Vimshottari years, PACE, characteristics |
| **Total**                   | **310 questions** |

### Metadata drills topic breakdown (`metadata_drills_mcqs.json`)

| Topic | # | What's drilled |
|-------|---|----------------|
| Planets — Sanskrit Names           |  7 | Sun→Surya, Moon→Chandra, Mars→Mangal, Mercury→Budha, Jupiter→Guru/Brihaspati, Venus→Shukra, Saturn→Shani |
| Planets — English Names            |  7 | Reverse lookups: Chandra→? Budha→? Brihaspati→? etc. |
| Planets — Standard Sequence        | 13 | Position-1 through Position-9 (Navagraha order); next/previous neighbour questions |
| Vimshottari — Dasha Sequence       | 13 | The order Ketu→Venus→Sun→Moon→Mars→Rahu→Jupiter→Saturn→Mercury and back; next/previous |
| Vimshottari — Duration             | 13 | Each planet's mahadasha length; longest, shortest, total = 120 |
| Nakshatras — Names by Position     | 28 | "Nakshatra #N is…?" for every position 1–27 plus "how many total" |
| Nakshatras — Sequence (Before/After) | 34 | What comes immediately after each Nakshatra, plus before-questions on key markers |
| Nakshatras — Lords                 | 27 | Lord of each of the 27 Nakshatras |
| Nakshatras — Reverse Lord Lookup   |  9 | "Which 3 Nakshatras does X rule?" — one per planet (the 9-spaced triplets) |
| Nakshatras — Lordship Pattern      |  6 | The repeats-every-9 rule and the shared-lord triplets |
| Nakshatras — Sign Placement        |  6 | Where Ashwini / Magha / Moola / Revati fall; Dand-Mool start vs end of row |

## Schema (per file)

```jsonc
{
  "session": 1,
  "sessionTitle": "Introduction to Astrology",
  "noteTitle": "Session 1 - Introduction",   // importer matches/creates StudyNote on this
  "version": "0.1.0-draft",
  "sourceFiles": ["session_1_"],
  "questions": [
    {
      "id": "s1-q01",                         // stable human-readable ID
      "topic": "Karma & Past Life",           // sub-topic tag (optional grouping)
      "stem": "...",
      "options": ["A", "B", "C", "D"],        // exactly 4 (IMPLEMENTATION_PLAN §13 row B)
      "correctIndex": 2,                      // 0..3
      "explanation": "...",                   // optional but supplied for all questions here
      "difficulty": "easy|medium|hard",       // optional
      "status": "draft"                       // default; flip to "published" only after human QA
    }
  ]
}
```

## QA workflow — required before publish

Per `IMPLEMENTATION_PLAN.md` §12 ("Astro accuracy: Human publish gate; no auto-publish from LLM") **and** per the Cursor note in the original brief:

1. **Review each question** against the corresponding session notes file (`session_1_` … `session_4`).
2. Fix wording, swap distractors, or remove items as needed. The `id` field is stable — keep it across edits so import diffs stay clean.
3. Only items the SME (Ankit / instructor) signs off on should be flipped from `"status": "draft"` to `"status": "published"`.
4. Run the importer once. Re-runs should be **idempotent on `id`** — recommend a unique constraint on `(noteId, externalId)` if you want to re-import patches.

## Loading questions into Postgres (required for real stems in the mobile app)

Practice mode reads **whatever is stored** in `mcq_questions`. If you only ever created placeholder rows via tests or manual API calls, the app will show placeholders — **not** this folder's JSON until you import it.

From the repo root (after `DATABASE_URL` is set and migrations are applied):

```bash
cd backend
npm run db:migrate:deploy   # or db:migrate in dev — applies prisma migrations including mcq external_id
npm run db:generate
npm run import-mcqs -- --publish
```

- **`--publish`** stores imported rows as **`published`** so learners see them in Main practice.
- Without **`--publish`**, rows default to **`draft`** and **will not appear** in practice.
- Optional: **`npm run import-mcqs -- --publish --files session_1_mcqs.json`** imports one pack only.

Importers upsert by JSON **`id`** (e.g. `s1-q01`, `m0-q01`), stored as **`external_id`** — safe to re-run after edits.

Existing learners keep a **frozen cycle** (`ordered_ids`) until it completes or you reshuffle: on mobile use **Home → “Shuffle question deck”** once after import (API `forceNewCycle: true`). Otherwise you may keep seeing old placeholder stems such as “Question 3 / Practice Note” while new MCQs exist in the database.

If an old pool of junk **published** MCQs is still diluting cycles, unpublish or delete those rows in admin tooling, or run targeted SQL only if you understand the data (e.g. draft rows without `external_id`).

Notes:
- v1 stays **draft-only** until the SME flips status — this is the safety gate from §12.
- Recommend adding an `externalId` (= `id` field here) column on `McqQuestion` so re-imports can patch without duplicating.

## Coverage map — what's covered vs. deliberately deferred

**Covered (factual + applied):**
- Session 1: Kundali basics, transit/Prarabdha definitions, Kids & Karma stages, 3P framework, 4 Purusharthas, 12 Bhav, Dharma/Artha/Kama/Moksha trines, Rahu/Mars house readings, Ashtakavarga scoring, Promise/Dasha/Transit, Karma flexibility (D1/D9/D7/D30), study order.
- Session 2: Four karmas (Sanchit/Prarabdh/Kriyaman/Aagami) + their houses, Karma Swaroop (Gita Ch. 4), Aakarma/Vikarma, 100-unit karma model, fixed/flexible/semi-flexible karma, Bhishma–Krishna 106th-life story, 4 Kundali styles (N/S/E/W), Nakshatra math (1N=13°20', 1 charan=3°20'), Charan I–IV impacts.
- Session 3: Tri-pod (Nakshatra/Rashi/Planet), Earth-fixed geocentric model, Rahu/Ketu definitions, 2.25 Nakshatras per Rashi, 4-row charan-distribution pattern (4-4-1, 3-4-2, 2-4-3, 1-4-4), Mool Nakshatra remedy, Vimshottari rooted in Moon's Nakshatra, Bhrigu/Narada/Ved-Vyas stories, astrologer ethics.
- Session 4: Element-Rashi rows, Dand-Mool Nakshatras, shortcut sign→charan-pattern mapping (0S through 11S), worked examples (Sun in Aries 8°42' → Ashwini III; Mercury Pisces 18°08' → Revati I), Navamsha (D9), Dashmansh (D10), problematic Nakshatras (Mool/Ashlesha/Jyestha) with charan-by-charan effects, PACE concept, Marriage indicators (7th/D9/D30), Gharbhadisht Dasha, Balarisht Yoga, classical survival rule, Vimshottari years for all 9 planets (sum = 120), Mool Shanti scope, malefic-in-6/8/12 remedy via Nakshatra lord, body-part associations for Ashwini/Bharni/Rohini, Rohini = Krishna's Nakshatra (16 kalas), Ardra → Rahu → monsoon prediction, late-degree birth risk.

**Deliberately NOT included in this draft** (flag for SME):
- Per-Nakshatra deity tables beyond the first ~6 Nakshatras (Session 4 table is partial in the notes; rest needs SME completion).
- Profession/Body-Part rows for Nakshatras beyond Ardra (the source table runs out partway).
- The full Mool/Ashlesha/Jyestha/Revati charan-by-charan tables only had partial entries; we kept the unambiguous ones.
- Yogas (Raj/Maha/Dhan/Sunapha/etc.) — not introduced until later sessions per the Q&A index.
- Indu Lagna, Sodhya Pinda, D10/Dashamsha analytics — later sessions.

## Known caveats to verify with SME

A few items where the source notes had handwritten ambiguity or partial info — please verify before publishing:

1. **s2-q07** — Bhagavad Gita Adhyay 4, shlokas 16-17-18. Cross-checking with classical sources: Ch 4 shlokas 16–18 do cover karma / akarma / vikarma. ✅ Looks consistent.
2. **s2-q16** — Gita Ch 2 shloka 27 on rebirth. The shloka is "jātasya hi dhruvo mṛtyuḥ…" — yes, supports rebirth doctrine. ✅
3. **s4-q11** — Navamsha value 3°20'. This coincides numerically with one Charan, which is correct (30°/9 = 3°20' = 13°20'/4). ✅
4. **s4-q14** / **s4-q15** — Mool & Ashlesha charan effects from Session 4 table. The notes were typed from handwriting; double-check that "loss of brother" (Ashlesha II) and "loss of wealth" (Ashlesha I) are the intended order, not transposed.
5. **s4-q48** — Vimshottari total = 120 years. Standard, but flagged here for completeness.
6. **s3-q03 / s3-q04** — "Moon south→north = Rahu" wording in the notes is the colloquial / dragon-head explanation; the technical definition is the lunar node where the Moon's path crosses the ecliptic ascending (Rahu / North Node) vs. descending (Ketu / South Node). The question follows the wording in the notes deliberately, but SME may prefer to reword the stem.

## How to extend

- Add session 5+ files as `session_5_mcqs.json`, `session_6_mcqs.json`, … same schema.
- Bump `version` (e.g., `0.2.0-draft`) when adding/editing questions in an already-released pack.
- Keep IDs stable — never reuse a deleted ID.
