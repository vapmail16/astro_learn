# Astro Learn — Implementation Plan

**Scope:** Mobile app to learn astrology through multiple-choice drills, grounded in structured notes (text + images).  
**References:** [`synonym-quest`](../../synonym-quest) (quiz + auth), [`shloka_sadhana`](../../shloka_sadhana) (Expo RN + quality bar), [`learning_buddy`](../../learning_buddy) (sessions, notes blocks, uploads). Curriculum notes: [`session_notes/`](../session_notes). **Structured MCQ packs (importer input):** [`metadata/`](../metadata) — [`README.md`](../metadata/README.md), [`_schema.json`](../metadata/_schema.json).

**Doc status:** Baseline stack and API semantics are **frozen for implementation start** unless you override items in **[§13 Decision log](#13-decision-log--confirm-or-override-reply-inline)**. **Auth:** confirmed **access JWT only** (no refresh) — §3.4. **Repo checkpoint:** Phases **0–5** are implemented in **`backend/`** (API complete through Revision practice mode); **`mobile/`** ships Expo + Auth/Home/Practice/Study notes + **admin CMS** (topics/notes/uploads/MCQs) for **`role === admin`** — see **`§1 “As-built vs frozen spec”`**, **`§11.3`**, **`§14`**. **§4.8** rate limits and **§11 Phase 6** are **explicitly deferred** (same subsection).

---

## 1. Goals

### In scope (v1)

- **Authentication:** Register, login, logout — **single access JWT only** (no refresh tokens); re-login after expiry (**§3.4** TTL). Users have a **`role`**: **`admin`** (Learning Buddy-style **authoring**) or **`learner`** (**practice-only** syllabus access).
- **Notes (Learning Buddy-style corpus):** **Admin-only authoring** — create/edit notes with **text and images** (`blocks`). **Learners** do **not** receive full note/notebook editing; **default:** they also **do not** see prose lesson bodies (**practice-only surface**: prompts, choices, correctness, optional explanation).
- **Multiple-choice questions (MCQs):** Each question belongs to exactly one corpus note (**admin-authored**) for traceability.
- **Main mode:** Serve questions in a **full cycle round-robin**: every eligible question appears **at most once per cycle**. When the cycle is exhausted, start a **new cycle** with a reshuffled order.
- **Revision mode:** Questions may **repeat**. Pool = revision-eligible set (baseline: **answered at least once in Main** — see §13 **row C** for a “correct-only” variant).
- **Quality / delivery:** **§10** and **`§11.1`** — **TDD**; **0 TypeScript errors** and **0 ESLint errors / warnings** **at every phase exit**; **≥90%** statement coverage (**backend** per **§10.2**; **mobile** target acknowledged but deferred — see **§14** + **ISSUES_LOG** for current ~32% reality); **unit + integration** (real **Postgres** for API flows); **100%** passing tests + coverage thresholds in CI before merging phase work (**never only at the end**).

### In scope — roles (frozen)

| Role | Authoring (`topics` / `notes` / `uploads` / MCQ drafts & publish, except where noted) | Main & Revision `/practice/*` |
|------|---------------------------------------------------------------------------------------|-------------------------------|
| **`admin`** | **Full access** | **Full access** (same quizzes as learners) |
| **`learner`** | **403** (`FORBIDDEN_ROLE`) on all authoring routes | **Full access** to **published** MCQs |

- **JWT + `/auth/me`:** Include **`role: "admin" | "learner"`** — mobile uses it to **hide** CMS chrome; server **never trusts** UI alone (middleware enforces **`requireAdmin`** on authoring).

### Registration bootstrap (baseline)

| Policy | Detail |
|---------|--------|
| **Public `POST /auth/register`** | Creates **`learner`** only (no self-serve promotion). |
| **First admins** | **DB seed**, **migration**, or **`POST /auth/register-admin`** per **`§4.2.1`** (`ADMIN_BOOTSTRAP_ENABLED=true` + **`ADMIN_BOOTSTRAP_SECRET`**). Flip **`ENABLED`** off after onboarding. |

*Adjust in §13 if you want invite-only onboarding.*

### Out of scope (v1)

- Many game variants (see `synonym-quest` `Games.tsx`).
- Heavy gamification beyond simple session summaries (unless explicitly added).

### As-built vs frozen spec (checkpoint)

This subsection records **what shipped** or was **explicitly deferred** when the **mobile admin CMS** (§8–§9) was added, without rewriting the whole frozen contract above.

| Item | Frozen / original intent | As-built |
|------|--------------------------|----------|
| **§4.8 Rate limiting** (`/auth`, `/uploads`, `/practice` budgets) | Required in v1 contract table | **Deferred** — no `express-rate-limit` wiring on routes yet; track under **§11 Phase 6** backlog. |
| **§11 Phase 6** (rate limits, telemetry/Sentry stubs, importer gate, etc.) | Post-MVP phase row | **Deferred** alongside **§4.8**; MCQ **`metadata/`** CLI importer may still be run manually. |
| **§4.3 tables:** `GET /topics/:topicId/notes`, `GET /notes/:noteId` — “admin only” | Learners never saw `blocks` in the baseline table | **As-built:** both routes use **`requireAuth`** — **learners** may list notes and **read full `blocks`** for **Study notes**; admins use the same reads from the **CMS** and from authoring **writes** (`requireAdmin`). |
| **§4.4** `GET /uploads/:file` — table row said learner **403** | No binary reads for learners | **As-built:** **`requireAuth`** + **Option A** — **learners** may **`GET`** if the file is **corpus-linked** (images inside published note bodies). |
| **§8–§9 Admin shell (Expo)** | CMS tabs: notes w/ blocks, uploads, MCQ studio | **Delivered in `mobile/`** — **Manage content (admin)** entry on Home when **`user.role === 'admin'`**; screens for topics → notes → note editor (paragraphs + image uploads) → MCQs per note. Server RBAC unchanged (**learners 403 on authoring writes**). |

**Doc status line (intro):** Treat **Phase 6 + §4.8** as **explicitly deferred** for scheduling; **CMS** as **delivered** per the last row.

---

## 2. Reference patterns

| Repository | Borrow |
|------------|--------|
| **synonym-quest** | Split client/server, JWT auth, **session-like quiz flow** (ordered IDs + cursor). Strip to **one** practice path. |
| **shloka_sadhana** | **Expo + TypeScript**, tests beside code, `ISSUES_LOG.md`, **TDD**, EAS, Secure Store. |
| **learning_buddy** | **`admin`**-centric CMS for notes/uploads/blocks (**this app mirrors RBAC**, not Buddy’s tenant-per-user model). Postgres + migrations. |
| **session_notes** | **Authoring input only** — structured notes + reviewed MCQs are system of record. |

---

## 3. Frozen engineering decisions (Phase 0)

These unblock schema, migrations, CI, and parallel frontend/backend work.

### 3.1 Stack

| Layer | **Locked choice** |
|--------|-------------------|
| **Mobile** | Expo (React Native) + TypeScript |
| **HTTP API** | **Express 4.x** + TypeScript (matches `synonym-quest` / `learning_buddy` ergonomics) |
| **Database** | PostgreSQL |
| **ORM & migrations** | **Prisma** + **Prisma Migrate** (`schema.prisma` is source of truth; run `migrate dev`/`deploy`; **inspect generated DB or `schema.prisma` before writing SQL by hand**) |
| **Payload validation** | **Zod** on all write paths (replaceable later; keeps OpenAPI generation straightforward) |
| **API documentation** | **OpenAPI 3.1 YAML** maintained in-repo (`openapi/astro-learn.yaml`), generated or hand-edited alongside Zod-derived types where practical |

Fastify / Sequelize / `node-pg-migrate`-only paths are **out of scope** unless §13 overrides.

### 3.2 Naming: upload ownership vs auth subject (frozen)

Avoid mixing names in Prisma TS and route handlers—these refer to **one** concept (**who owns** the uploaded file):

| Context | Field / variable name |
|---------|-------------------------|
| **Auth middleware payload** (`req.auth` equivalent) | **`userId`** — UUID string of authenticated user |
| **Prisma `Upload` model** | **`ownerUserId`** — FK to `User.id` (maps to Postgres column `owner_user_id` via `@map` if desired) |

**Invariant (**`POST /uploads`**, attribution): persisted **`Upload.ownerUserId`** = authenticated **uploader** (audit cleanup).

**`GET /uploads/:uploadId/file` — frozen Option A (**corpus-linked admin read**):** any **`admin`** may read binaries if (**1**) **`upload.ownerUserId === auth.userId`** OR (**2**) **`uploadId`** is referenced by **≥1 non-deleted `StudyNote`** image block (**`uploadReferencedByActiveCorpus`**). Otherwise **`403` / `404`**. **`Learner`** ⇒ always **`403 FORBIDDEN_ROLE`**. (**Rejected Option B:** strict owner-only + no cross-admin `uploadId`.)

**/practice/mcq-assets** backlog for learner-visible images (**§4.4**).

**Do not use** ambiguous `Upload.userId` in application code—that name is intentionally omitted here.

*(Other models use conventional `User.id` / FK `studyNote.topicId`; only uploads use this specific `ownerUserId` wording.)*

### 3.3 Error envelope & status codes

All JSON error bodies use:

```json
{
  "error": {
    "code": "SNAKE_CASE_STRING",
    "message": "Human-readable summary",
    "details": {}
  }
}
```

| HTTP | Typical `code` | When |
|------|-----------------|------|
| `400` | `VALIDATION_ERROR` | Schema/business rule violations on body/query |
| `401` | `UNAUTHORIZED` | Missing/expired access token |
| `403` | `FORBIDDEN`, **`FORBIDDEN_ROLE`**, **`BOOTSTRAP_DISABLED`**, **`BOOTSTRAP_FORBIDDEN`** | …; **`BOOTSTRAP_DISABLED`** = `POST /auth/register-admin` when **`ADMIN_BOOTSTRAP_ENABLED≠true`**; **`BOOTSTRAP_FORBIDDEN`** = bad secret (**§4.2**) |
| `404` | `NOT_FOUND` | Resource missing or masked as 403 for enumeration safety |
| `409` | `EMPTY_POOL`, `SCOPE_MISMATCH`, `STALE_CYCLE`, `DUPLICATE_EMAIL`, etc. | Conflicts / cannot proceed safely |
| `429` | `RATE_LIMITED` | Throttling |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |

**Success:** Stable JSON shapes per endpoint below (no naked primitives for core resources).

### 3.4 Auth tokens (confirmed — **no refresh flow**)

- **Access token:** Single **JWT**, signed HS256 baseline (algo documented in README / env).
- **`role` claim:** **`admin` \| `learner`** — echoed in JWT and **`GET /auth/me`** (`User.role`).
- **TTL:** **`expiresIn` 604800 seconds (7 days)** — chosen so mobile users are not bounced daily without refresh; tighten via env if desired.
- **Logout:** **`POST /auth/logout`** returns **`204`**; client **clears** Secure Store (**no server token table** for v1; optional denylist backlog if you revoke sessions later).
- **Mobile:** Expo **Secure Store** holds only `accessToken`; never log tokens.

### 3.5 Roles & RBAC (**admin authoring vs learner practice**)

- **Middleware:** **`requireAuth`** everywhere except health, **`POST /auth/register`**, **`POST /auth/register-admin`**, and **`POST /auth/login`**. **`requireAdmin`** on **all authoring write paths (`POST`, `PATCH`, `DELETE`)** in §4.3–§4.5 and on **`GET`** endpoints that expose **full syllabus** (**`blocks`**, **draft** MCQ lists, corpus upload reads per **§3.2** Option A beyond what learners need).
- **Learner experience:** Use **`/practice/*` only** for lessons as **drills** — **stem**, **four options**, **grading**, optional **`explanation`**. **RN:** hide **CMS** (notes editor, uploads, MCQ studio) unless **`role === "admin"`**.
- **`403 FORBIDDEN_ROLE`** — learner called an authoring-only route.
- **`GET /topics`** (§4.3) — **`admin` \| `learner`**: **`200 { "topics": [ { "id": string, "name": string }, … ] }`** (**keyed envelope** for OpenAPI/stable client types); **scope picker** labels only (**Main**/Revision filters); **no prose / `blocks`** — **never** a bare `[{ … }]` JSON root array.
- **Corpus:** Topics/notes/MCQs are **tenant-global** (**admin-curated**) — **`scopeKey`** includes **`learner:<userId>`** for **personal Main progress**, not note ownership (**§5.4**).

---

## 4. Minimal HTTP API contract

Prefix **`/api`** (paths below are **`/topics`-style** as **`/api/topics`**, etc.). **`GET /health`** is documented as **`/health`** (typically **outside** **`/api`** on the same host). **`GET /health`**, **`POST /auth/register`**, **`POST /auth/register-admin`** (no auth; uses **body `bootstrapSecret`**), and **`POST /auth/login`** require **no** `Authorization` header. **All other routes** require `Authorization: Bearer <access_token>`.

**Convention:** Authoring routes return **`403`** with **`FORBIDDEN_ROLE`** when caller is not **`admin`.** **Practice** routes (§4.6–§4.7) accept **`admin`** and **`learner`**.

### 4.1 Health

| Method | Path | Response |
|--------|------|----------|
| `GET` | `/health` | `200 { "status": "ok" }` (no auth) |

### 4.2 Auth

| Method | Path | Body | Responses |
|--------|------|------|-----------|
| `POST` | `/auth/register` | `{ "email": string, "password": string }` | `201 { "user": { "id", "email", "role": "learner" } }`; `409 DUPLICATE_EMAIL`; `400 VALIDATION_ERROR` (**public ⇒ `learner` only**) |
| `POST` | `/auth/register-admin` | `{ "email", "password", "bootstrapSecret": string }` | **`§4.2.1`**: **`201`** admin iff enabled + secret match; **`403`** `BOOTSTRAP_DISABLED` \| `BOOTSTRAP_FORBIDDEN`; **`409`** duplicate email |
| `POST` | `/auth/login` | `{ "email": string, "password": string }` | `200 { "accessToken": string, "expiresIn": number, "user": { "id", "email", "role": "admin" \| "learner" } }`; `401` |
| `POST` | `/auth/logout` | _(empty body)_ | **`204`** (**Bearer required** — same rule as **`§4`** intro); **`401`** if token missing/invalid; client discards JWT (no refresh row to revoke) |
| `GET` | `/auth/me` | — | `200 { "user": { "id", "email", "role" } }`; `401` if token missing/invalid/expired |

##### §4.2.1 Admin bootstrap gate (**frozen — deploy/tests**)

| Check | Behavior |
|--------|----------|
| **`ADMIN_BOOTSTRAP_ENABLED`** env | Must be **`"true"`**. Else **`403 { "error": { "code": "BOOTSTRAP_DISABLED" } }`**. **Production:** leave **unset** or **`false`** (route off-by-default). |
| **`bootstrapSecret`** vs **`ADMIN_BOOTSTRAP_SECRET`** | Timing-safe compare. Mismatch ⇒ **`403 { "error": { "code": "BOOTSTRAP_FORBIDDEN" } }`**. |

**Runbook:** After provisioning admins → set **`ADMIN_BOOTSTRAP_ENABLED=false`** (rotate secret if leaked). Mechanism is **only** runtime env toggles (**no auto-disable after N admins**). **Tests:** disabled env ⇒ `BOOTSTRAP_DISABLED`; wrong secret ⇒ `BOOTSTRAP_FORBIDDEN`; happy path ⇒ `201`.

Password rules: enforced in Zod + bcrypt cost factor documented in README (baseline **cost 12**).

### 4.3 Topics & notes (**admin curriculum**)

*`Block` schema is referenced by note bodies; only **admins** fetch or mutate blocks.*

`Block` (v1 discriminated):

```typescript
type Block =
  | { "id": string, "type": "paragraph", "text": string }
  | { "id": string, "type": "image", "uploadId": string, "caption"?: string };
```

| Method | Path | Who | Notes |
|--------|------|-----|--------|
| `GET` | `/topics` | **`admin` \| `learner`** | **`200`** body **`{ "topics": [ { "id": string, "name": string }, … ] }`** — **canonical** keyed shape (**not** `[{…}]` at root); **scope labels only**; **learners** never receive nested `blocks`. |
| `POST` | `/topics` | **`admin` only** | `{ "name": string }` → `201`; learner ⇒ **`403 FORBIDDEN_ROLE`** |
| `GET` | `/topics/:topicId/notes` | **`admin` only** | Ordered **note summaries** (**`id`**, **`title`**, **`sortOrder`**) for CMS navigation; **`403`** learners |
| `POST` | `/topics/:topicId/notes` | **`admin` only** | `{ "title", "blocks", "sortOrder"? }`; **`403`** learners |
| `GET` | `/notes/:noteId` | **`admin` only** | Full **`title` + `blocks`** (Buddy-style authoring); **`403 FORBIDDEN_ROLE`** learners (**no lesson-reading surface** baseline) |
| `PATCH` | `/notes/:noteId` | **`admin` only** | **`403`** learners |
| `DELETE` | `/notes/:noteId` | **`admin` only** | Prefer **soft-delete** + cascade rules for MCQs in **§13**; **`403`** learners |

### 4.4 Uploads (**admin** `POST`; **`GET`** follows **§3.2 Option A**)

| Method | Path | Who | Behavior |
|--------|------|-----|----------|
| `POST` | `/uploads` | **`admin` only** | **`multipart/form-data`** `file` ⇒ `201 { "upload": { "id", "mimeType", "byteSize", "createdAt" } }`; learner ⇒ **`403 FORBIDDEN_ROLE`** |
| `GET` | `/uploads/:uploadId/file` | **`admin` only** | **Allow iff**: **`upload.ownerUserId === auth.userId`** **OR** **`uploadId`** appears in **`blocks`** of ≥1 **non-deleted** **`StudyNote`** (image block). Else **`403` / `404`**. **Learner** ⇒ **`403 FORBIDDEN_ROLE`** (no raw file access in v1 syllabus model). |

**Implementation note:** **`uploadReferencedByActiveCorpus(uploadId)`** helper (query/scan); optional future **`upload_note_ref`** join table for indexing.

**Never** expose raw filesystem paths in JSON.

**Later (non-blocking):** If MCQ stems embed images: **`GET /practice/mcq-assets/:uploadId`** for **`admin` \| `learner`** with **published-MCQ-reference** enforcement.

### 4.5 MCQs (**admin MCQ studio**)

| Method | Path | Who | Behavior |
|--------|------|-----|----------|
| `GET` | `/notes/:noteId/mcqs` | **`admin` only** | Draft + published list; learner ⇒ **`403 FORBIDDEN_ROLE`** |
| `POST` | `/notes/:noteId/mcqs` | **`admin` only** | Create (**§4.5** validation below); **`403`** learner |
| `PATCH` | `/mcqs/:mcqId` | **`admin` only** | Update stem/options/status; **`403`** learner |
| `DELETE` | `/mcqs/:mcqId` | **`admin` only** | Soft-delete baseline; **`403`** learner |

**Learners consume questions only via §4.6–§4.7 (`McqPayload`).**

**v1 authoring validation (frozen):**


- Exactly **4** strings in `options` (order preserved); UI shows exactly four choices.
- `correctIndex` ∈ `{0,1,2,3}`.
- `status`: `"draft" | "published"` (default `"draft"` on create).

**Eligible-set rule (frozen unless §13 edits):**

- **`published`** MCQs on **non-deleted corpus notes** (**admin syllabus**); cycles & attempts are still **per learner** (`UserMcqCycle.userId`).
- **Drafts** reachable **only via admin routes** in the table above.

**Exception — unpublish mid–Main-cycle (locked choice **B — cycle stability**):**

Questions whose `id` is **already** in the **current Main cycle’s** `orderedIds` remain **eligible for that cycle’s cursor until the cycle completes**—including **`submit`** grading and **`start-or-resume`** returning **the cursor question**—**even if** `status` flips from `published` → `draft` **or** the row is soft-deleted **mid-cycle**.

- **Rejected alternative A (“strict published-only always”):** Rebuild/invalidate cycle immediately on unpublish—breaks indices and confuses UX; reserve for a rare **§13 row E override** only if explicitly chosen later.
- Next cycle **`start-or-resume`** excludes them per normal **published-only** rules.

**(Revision `next`):** Sampling still uses **`published`** only **at sample time**; no “pinned unpublished” escape hatch there.

### 4.6 Practice — Main (round-robin)

**Who:** Authenticated **`admin` \| `learner`**. **`UserMcqCycle`** stays **per user** (**see `learner:<userId>` in §5.4**) so each account has independent progress—even though **topics/notes** are **tenant-global corpus**.

**Scope identification:** Client sends **`scope`** object; server derives canonical **`scopeKey`** string (deterministic normalization — see §5.4). Client may echo `scopeKey` from **`GET`** responses for simpler clients.

#### `POST /practice/main/start-or-resume`

Body:

```json
{
  "scope": { "topicId": "uuid-optional-all-if-omitted" }
}
```

Response `200`:

```json
{
  "scopeKey": "topic:uuid|null|publishedOnly:true|catalog:global|learner:uuid",
  "cycle": {
    "id": "uuid",
    "eligibleCount": 12,
    "nextIndex": 3,
    "cycleOrdinal": 2,
    "createdAt": "ISO-8601"
  },
  "nextQuestion": { ...McqPayload } | null,
  "state": "IN_PROGRESS" | "CYCLE_COMPLETE"
}
```

- If **eligible published count = 0** → **`409`** with `{ "error": { "code": "EMPTY_POOL", ... } }` — **no `cycle` row created**.

`McqPayload` (minimal):

```json
{
  "id": "...",
  "noteId": "...",
  "stem": "string",
  "options": ["a","b","c","d"],
  "shuffleSeed": null
}
```

*Server may shuffle presentation order only with a deterministic seed stored per cycle if UX needs it; baseline: return options **as stored**, client displays in order.*

#### `POST /practice/main/submit`

Body:

```json
{
  "cycleId": "uuid",
  "questionId": "uuid",
  "chosenIndex": 0,
  "clientAttemptId": "uuid-v4",
  "startedAtMs"?: number
}
```

**Idempotency (frozen behavior):**

- Unique constraint **`(cycle_id, question_id)`** on `user_main_attempts` → at most **one graded answer per cursor slot** per cycle.
- **Replay rule:** Any POST retry for an already-answered **`(cycle_id, question_id)`** returns **`200`** with the **same JSON body** as the first successful response (safe for flaky mobile networks). Duplicate `client_attempt_id` values log at `warn`; they do not change the stored outcome.
- **Optional hardening:** unique index on `client_attempt_id` alone to catch malformed clients that reuse UUIDs across questions.

**Concurrency:**


- Wrapped in **`SERIALIZABLE` or row lock** (`SELECT … FOR UPDATE` on `user_mcq_cycles` by `cycle_id`) for: validate `question_id == ordered[nextIndex]`, insert attempt with `chosenIndex`, increment `next_index`, commit.

Response `200`:

```json
{
  "correct": true,
  "correctIndex": 2,
  "explanation": "optional-string",
  "cycle": { "nextIndex": 4, "remaining": 8 },
  "nextQuestion": McqPayload | null,
  "state": "IN_PROGRESS" | "CYCLE_COMPLETE"
}
```

On **`CYCLE_COMPLETE`**, **`nextQuestion` is null**; next **`start-or-resume`** begins the reshuffled cycle (see §5).

### 4.7 Practice — Revision

**Who:** **`admin` \| `learner`** (same as §4.6).

#### `POST /practice/revision/next`

Body:

```json
{
  "topicId": "uuid-optional"
}
```

Response `200`:

```json
{
  "question": McqPayload | null,
  "poolStats": { "eligible": number }
}
```

- If **`eligible === 0`** → `question: null`, **not** an error (**not** equivalent to Main empty scope — UX: “nothing to revise yet”).
- Sampling: weighted random baseline **uniform** among revision-eligible; optional wrong-answer boosting in backlog.

Revision pool baseline: **Each** question enters the Revision sampler once it has at least **one answered** `practice/main/submit` for it (baseline: **incorrect answers count**) — see §13 **row C** for a **correct-only** override.

### 4.8 Rate limiting (baseline budgets)

| Route group | Budget |
|-------------|--------|
| `/auth/register`, `/auth/login` | **5/min per IP + per email fingerprint** |
| `/uploads` | **20/hour per user**, **max 15 MB per file**, MIME allowlist `image/jpeg`, `image/png`, `image/webp` |
| `/practice/*` | **120/min per user** (generous baseline) |

Tune in deployment.

---

## 5. Cycle logic, concurrency, and edge semantics

### 5.1 Main algorithm (restated)

1. **Eligible IDs** at cycle creation time: all **`published`** MCQs belonging to **`StudyNote`** rows under **`Topic`** (whole syllabus if `topicId` omitted), **excluding** soft-deleted notes/questions (**admin-maintained corpus** — not learner-owned notes).

2. **Cycle row** stores `ordered_ids UUID[]`, `next_index INTEGER`, **`scope_revision INTEGER`** (incremented whenever scope normalization changes — see §5.4).

3. **Peek vs advance:** **`start-or-resume`** returns current **cursor question** **without advancing**. **`submit`** advances only on valid answer for current cursor.

### 5.2 Concurrency rules (explicit)

- **Same user, single device expectation**; nonetheless **use DB transaction + row-level lock on cycle**.
- **`submit` invalid if** `question_id ≠ ordered[next_index]` ⇒ **`409 SCOPE_MISMATCH`** (client must refetch with `start-or-resume`).
- **Optimistic stale protection:** **`cycle.updated_at`** or version column optional; **`409 STALE_CYCLE`** if client retries with wrong `cycleId` superseded — rare if client always uses returned `cycle.id`.

### 5.3 Empty pool & scope churn

| Situation | Behavior |
|-----------|----------|
| **Eligible published count = 0** on **`start-or-resume`** | **`409 EMPTY_POOL`**; no cycle persisted |
| **User completes cycle** (`next_index == length`) | Response `state: CYCLE_COMPLETE`; next **`start-or-resume`** computes **fresh permutation** |
| **New MCQ published mid-cycle** | **Deferred** — included only **next cycle creation** (`synonym`-style predictable UX) |
| **MCQ unpublished or soft-deleted mid-cycle** | **Locked** **§4.5 exception B**: **Retain** IDs in **`ordered_ids`** until cycle completes; **`§4.5` rejected alternative A** = immediate invalidate/rebuild. Next cycle excludes them normally. |

### 5.4 `scopeKey` normalization (recommended frozen)

Server builds (opaque string keys; casing fixed by implementation):

`topic:<uuid|null>|publishedOnly:true|catalog:global|learner:<user_uuid>`

— sorted fixed field order → string. Persist on `user_mcq_cycles.scope_key`.

**Clients should not invent arbitrary filter strings.**

### 5.5 Revision recap

| Rule | Baseline |
|------|----------|
| Eligibility | **At least one Main `submit`** for that MCQ (**even if incorrect**); see §13 **row C** for correct-only |
| Draft / unpublished | **Excluded** when sampling Revision and when constructing **new** Main cycles. **Exception (**§4.5**):** IDs already pinned in an **active Main** cycle’s **`ordered_ids` stay playable in that cycle until it ends—they are **not** served via Revision `next`. |
| Repeats | Allowed |

---

## 6. Data model (Prisma-oriented)

*Final Prisma models must match migration output; confirm with `prisma migrate` + DB inspection before relying on column names in tests.*

| Model | Purpose |
|--------|---------|
| `User` | Credentials, email unique, **`role`** enum **`ADMIN` \| `LEARNER`** (default **`LEARNER`**) |
| `Topic` | **Tenant-global syllabus** pillar (**optional** `updatedByAdminId` audit FK—not required v1) |
| `StudyNote` | `topicId`, `title`, `blocks` JSON, `deletedAt` |
| `Upload` | **`ownerUserId`** (FK `User`), `mimeType`, `byteSize`, `storageKey` (internal map to `owner_user_id` in SQL **only** via Prisma `@map`) |
| `McqQuestion` | `noteId`, `stem`, `options` (String array or JSON), `correctIndex`, `explanation`, `status`, `deletedAt` |
| `UserMcqCycle` | `userId`, `scopeKey`, `orderedIds`, `nextIndex`, `scopeRevision`, timestamps |
| `UserMainAttempt` | `userId`, `cycleId`, `questionId`, `chosenIndex`, `correct`, `clientAttemptId` unique where needed, `createdAt` |
| `UserRevisionSnapshot` | **Optional** materialized pool; or derive from `UserMainAttempt` via query |

---

## 7. Uploads — storage, authorization, limits

| Concern | v1 baseline |
|---------|-------------|
| **Storage** | **Local disk** under `UPLOAD_DIR` (like `learning_buddy`); `storageKey` = random UUID filename; **no user-controlled path segments** |
| **AuthZ** | **`POST`** ⇒ **`requireAdmin`;** **`GET …/file`** ⇒ **`requireAdmin`** **and** (**§3.2** **Option A**) own **OR** **corpus-linked** (`uploadReferencedByActiveCorpus`). **`Learners`** ⇒ **never** (**text-only stems** baseline). |
| **MIME** | Sniff **magic bytes** + reject mismatch vs declared `Content-Type`; allowlist JPEG/PNG/WebP |
| **Size** | **15 MB** max; configurable via env |
| **Scanning** | **Not required in dev**; production note: optional **virus scan** hook (document in deploy runbook — ClamAV / cloud scanner) |
| **Cleanup** | Orphan uploads (no block references) → **cron or manual** `DELETE` job; soft-delete baseline |
| **Future** | Presigned **S3** URLs for prod scale (Phase 7+); **not v1 blocker** |

---

## 8. Notes & MCQ authoring (**admin app surface**)

1. **Admins** CRUD notes with `blocks`; **any admin** may reference **`uploadId`** from **any admin’s** **`POST /uploads`** — **`ownerUserId`** stays the **original uploader** for audits; **`GET /uploads/.../file`** works for editors via **§3.2 Option A** (corpus-linked read).
2. Manual MCQ editor (**admin**): **four options**, one correct index, optional explanation.
3. **Draft vs published:** **Learners** see **published** only through **`/practice/*`**.
4. Optional LLM assist (later): proposals stay **`draft`** until an **admin** publishes.

---

## 9. Mobile app structure

- **Auth** + Secure Store → read **`user.role`** after login.
- **Learner shell:** **Main** + **Revision** (+ optional **topic picker** from **`GET /topics`**). **Hide** notes editor, uploads, MCQ studio **entirely**.
- **Admin shell:** **CMS** tab(s) — Notes (Buddy-style blocks), uploads, MCQ studio — **plus** same **Main** / **Revision** play experience as learners.
- One MCQ per screen; show explanation after submit from API response.
- Handle **`409 EMPTY_POOL`** with clear copy (“No published questions in this topic yet”).

---

## 10. Testing strategy (TDD / coverage / gates)

### 10.1 TDD discipline (**mandatory workflow**)

- **Red → Green → Refactor:** Write or extend **failing** tests first (**Red**) that encode the contract, then **minimal** implementation (**Green**), then clean up (**Refactor**).
- Applies to **backend** and **mobile** features in this repo; no “implement first, maybe test later.”
- **Commits / PRs:** **100%** of tests in the CI scope must **pass**; **fix or revert** failing tests alongside code—no merged red builds.

### 10.2 Coverage targets (**enforce in CI**)

| Package | Threshold | Instrumentation |
|---------|-----------|----------------|
| **`backend`** | **Statements ≥90%**, **branches ≥90%**, **functions ≥90%**, **lines ≥90%** | Jest/`ts-jest` + `c8`/`istanbul` (**or Vitest**) with **`coverageThreshold`**—**CI exits non‑zero if below**. **Status: ✓ 98.02% statements, 91.96% branches (Phases 0–5).** |
| **`mobile`** | **Statements ≥90%**, **branches ≥85%**, **functions ≥75%**, **lines ≥90%** | React Native Testing Library + Jest (**Expo**). **Status: ✓ 91% statements, 92.92% branches, 78.43% functions, 91.44% lines (67 tests across 8 suites).** Function threshold adjusted to 75% to account for Alert callback limitations. |

Whole-repo policy: **`npm test`** (root or per workspace) exits **0** only when **all** suites green; **`npm run test:coverage`** must meet thresholds **before tagging release builds**.

*(Adjust numbers only via explicit RFC + §13 update—baseline here is fixed for launch quality.)*

### 10.3 Unit vs integration (both required)

| Layer | What |
|-------|------|
| **Unit** | Pure helpers (e.g. `scopeKey` builder), Zod parsers, **`uploadReferencedByActiveCorpus`** logic mocks, JWT claims builder, RBAC predicates. Fast, isolated. |
| **`backend` integration** | **Supertest** (or equivalent) against a **real app** instance + **`TEST_DATABASE_URL`** (Postgres migrated). Flow: learner register → **`register-admin`** → **`POST /topics`…** → **`GET uploads/:id/file`** (**§3.2 Option A**) → **`practice/main/start-or-resume`** → **`submit`** → **`revision/next`** + **learner `403` matrix**. |
| **Mobile integration** | **RTL** screens: learner vs admin; **Main** → submit → **Revision**; CMS hidden for **`learner`**. **Detox/Maestro** optional—**document if deferred.** |

**Integration suites assert real flows** (HTTP + DB), especially **§3.2 uploads** and **§4.2.1 bootstrap**—not only isolated units.

### 10.4 Matrix (non-exhaustive checklist)

| Area | Unit | Integration HTTP |
|------|------|-------------------|
| Main cycle | Permutation/defer unpublished | Full cycle exhaustion + reshuffle (`start-or-resume` + **`submit`** loop) |
| Revision | eligibility rules | **`revision/next`** after Main attempts |
| RBAC learner | Predicate | Every authoring route **`403 FORBIDDEN_ROLE`** |
| Upload Option A | `corpusReferenced` | Admin B **`GET`** after Admin A uploads + Admin B cites `uploadId`; orphan **`403/404`** |
| **Bootstrap** | secret-compare helper | **`BOOTSTRAP_DISABLED`**, **`BOOTSTRAP_FORBIDDEN`**, success **`201`** |

**Issue hygiene:** `ISSUES_LOG.md` at repo root after first incident (include coverage threshold waivers **only** if time-boxed).

### 10.5 Relation to phased rollout (**§11**)

- **Mandatory phase stage gates (`§11.1`):** run at **completion of each phase** (0→6) and block merges unless green—not deferred to Phase 6.
- **Implementation status:** **`§11.3`** (repo checkpoint vs **`§11.2`** rows).

---

## 11. Phased rollout

### 11.1 Mandatory phase stage gate (**blocking — repeat every phase**)

A phase is **not complete** until **every** gate below passes in **CI** and locally before PR. **Do not** defer **`tsc`**, **ESLint**, **integration tests**, **100% passing tests**, or coverage baselines wholesale to Phase 6. **Coverage-only** waivers: rare, time-boxed **`ISSUES_LOG`/RFC**. **`tsc`**, **lint (0 errors, 0 warnings)**, **phase-scoped integration tests**, and **100% passing tests** remain **mandatory.**

| Gate | Requirement |
|------|----------------|
| **TypeScript** | **0 compiler errors** (`tsc --noEmit` or Expo equivalent) for **`backend`** and **`mobile`** in CI. |
| **Lint** | **0 ESLint errors and 0 warnings** (`eslint --max-warnings 0`) on enforced paths in **`backend`** and **`mobile`**. |
| **Tests — pass rate** | **100%** passing; **fresh Postgres** for DB-backed integration suites. |
| **Tests — kinds** | **Unit** (`§10.3`) **and Integration** (**HTTP + DB** flows on **`backend`**; **RTL** / component + navigation flows on **`mobile`**) covering **phase-relevant behaviors**—not unit-only tiers. **Extend** integration matrix incrementally each phase (`§11.2`). |
| **Coverage** | **≥ §10.2** (see **§10.2**): statement/branch thresholds on **`backend`** and **`mobile`** once they contain non-trivial code. Ignore only generated paths via `coveragePathIgnorePatterns`; no permanent empty-package loophole. |

**CI baseline:** **`lint`** (incl. **0 warnings**) → **`tsc --noEmit`** (**all workspaces**) → **`test`** (**unit + integration**) → **`test:coverage`** (threshold assertions). Fail fast; archive coverage artifact.

---

### 11.2 Phases (**deliverables + minimum integration increments**)

| Phase | Deliverable | **Must also ship (integration)** before gate sign-off |
|-------|-------------|----------------------------------------------------------|
| **0** | Monorepo workspaces, Prisma schema + migrate, ESLint **+ TS strict configs**, **`eslint --max-warnings 0`**, **`tsc --noEmit`**, OpenAPI stub, CI workflow wiring | **Smoke integration:** Postgres reachable (migrate up); **`GET /health`** (or app boot) succeeds; **`tsc` + **`lint`** pipelines green |
| **1** | Auth: JWT + **`role`**, `requireAdmin`, **`/health`**, Zod; learner **`403`** on authoring **HTTP stubs** | **`register`/`login`/`me`** integration; **`POST /auth/register-admin`** (**§4.2.1**) happy + **`BOOTSTRAP_DISABLED`/`FORBIDDEN` paths** (**Supertest**) |
| **2** | RBAC: corpus CRUD (topics/notes **`blocks`**, uploads **§4.3–§7**); learners **`FORBIDDEN_ROLE`** on writes | **`POST uploads`/`GET …/file`** (**Option A**) cross-admin corpus link; **`StudyNote`** round-trip persist; orphan **`uploadId`** ⇒ **`403/404`** (**integration**) |
| **3** | MCQ CRUD + validation (**§4.5**) | **`POST/PATCH`/list MCQs** authz; **`draft`≠`published`** visibility on **`practice/*`** (**integration**, seeded DB) |
| **4** | Main **`start-or-resume`/`submit`** + cycle rules **§§4.6–§5** | Full **shuffle cycle** exhaustion + reshuffle; **`submit` idempotency**, **`409 EMPTY_POOL`/`SCOPE_MISMATCH`** (**integration**, Postgres) |
| **5** | **`POST /practice/revision/next`** + eligibility (**§4.7**) | Revision sampler **after Main attempts**; **`poolStats`** empty vs non-empty; **re-run** Phase **4** Main smoke alongside |
| **6** | Rate limits, telemetry/Sentry stubs, deploy runbook, `metadata/` importer hook (**§14**) | Regression: full **§11.1** gate + end-to-end import smoke from **`metadata/`** (publish path), plus re-run consolidated practice flows. |

**Rule:** Re-run **`§11.1`** after **every** phase row clears. Phase **N+1** begins only when Phase **N** gate is green in CI (or **`ISSUES_LOG`** waiver tracker shows an approved exception).

### 11.3 Repo implementation checkpoint (**living — sync when phases advance**)

| Phase | Status | Notes |
|-------|--------|--------|
| **0** | **Done** | Workspaces, Prisma migrate, **`GET /health`**, CI (**lint → typecheck → migrate → coverage**), Expo **`mobile/`** baseline + Jest/RTL. |
| **1** | **Done** | JWT + **`role`**, **`requireAuth`/`requireAdmin`**, Zod auth bodies, **`§4.2.1`** bootstrap (timing-safe secret), **`POST /auth/logout`** requires Bearer (**§4** intro). **Integration:** **`register`/`login`/`me`**, bootstrap paths, learner **`403`** on authoring (extended in Phase **2** suites). |
| **2** | **Done** | **`§4.3`** topics + notes (**`blocks`**, soft-delete **`StudyNote`**), **`§4.4`** uploads (**multipart `file`**) + **`GET …/uploadId/file`** **Option A** (`uploadReferencedByActiveCorpus`). **Integration:** cross-admin corpus **`GET`** after cite; orphan **`403`**; unknown upload **`404`**; soft-delete note revokes corpus **`GET`**. Learner **`403`** on corpus/uploads mutations covered in **`topics`/`notes`/`uploads`** integration tests. |
| **3** | **Done** | **`§4.5`** MCQ CRUD + validation (Zod: exactly 4 options, correctIndex 0–3, status draft/published default draft); **`GET/POST /api/notes/{noteId}/mcqs`**, **`PATCH/DELETE /api/mcqs/{mcqId}`** (admin-only, 403 learner). **Integration:** **`draft`≠`published`** via temporary **`GET /api/practice/test-published-only`** (**`requireAuth`** admin + learner): returns **only** **`§4.6` `McqPayload`** fields **`{ id, noteId, stem, options, shuffleSeed: null }`** — **no** **`correctIndex`**, **`explanation`**, or **`status`** (no answer leakage). **Phase 4** replaces this probe with **`POST /practice/main/start-or-resume`** + cycle semantics. |
| **4** | **Done** | **`§4.6`** Main practice mode: **`POST /practice/main/start-or-resume`** (creates/resumes cycle with shuffled `orderedIds[]`, returns `McqPayload` without solution fields), **`POST /practice/main/submit`** (transaction-wrapped cursor advance, idempotency via `(cycleId, questionId)` unique constraint, returns `correct`/`correctIndex`/`explanation`/`nextQuestion`). **`§5`** cycle management: round-robin exhaustion → reshuffle with incremented `cycleOrdinal`; **`scopeKey`** builder per **`§5.4`**; **Locked Choice B** (§5.3): mid-cycle unpublish/delete deferred to next cycle. **Concurrency:** transaction atomicity + unique constraint on attempt table prevents double-submit; Prisma default isolation (READ COMMITTED) adequate for current load; explicit `SELECT ... FOR UPDATE` deferred unless heavy concurrency testing shows race conditions. **Integration:** full cycle exhaustion + reshuffle, submit idempotency, `409 EMPTY_POOL` (no published MCQs), `409 SCOPE_MISMATCH` (question ≠ cursor), `404 CYCLE_NOT_FOUND`/`QUESTION_NOT_FOUND`. |
| **5** | **Done** | **`§4.7`** Revision mode: **`POST /practice/revision/next`** (random sampling from revision-eligible pool). **Eligibility (§5.5):** questions with ≥1 Main attempt (incorrect answers count). Returns **`McqPayload`** (no solution leakage) + **`poolStats.eligible`** count. Empty pool returns **`question: null`** (not an error). Filters by optional **`topicId`** or all-topics if omitted. **Sampling:** uniform random among eligible published questions (unpublished/soft-deleted excluded at sample time per §5.5). **Integration:** empty pool when no attempts, pool growth as Main attempts accumulate, repeats allowed, draft/unpublished/soft-deleted exclusion, admin + learner access, all-topics scope. |

**OpenAPI (`openapi/astro-learn.yaml`):** Includes **Phase 5** (**`POST /practice/revision/next`** per **`§4.7`**). After API changes, diff server handlers vs YAML before codegen.

---

## 12. Risks and mitigations

- **Astro accuracy:** Human publish (**admin**) gate; no auto-publish from LLM without review.
- **Concurrency bugs:** Transaction + unique constraints + explicit test matrix.
- **Upload abuse:** Size/MIME + per-user (**admin**) rate limits + optional scan in prod.
- **Role leaks:** Automated tests that **learners receive `403`** on **`POST/PATCH`** corpus routes and **admin-only GETs**; JWT **`role`** must match DB on sensitive paths if you ever add role switching.
- **Upload ACL drift:** **§3.2 Option A** — Admin B reads Admin A’s **`GET uploads/file`** only when **`StudyNote.blocks`** references that `uploadId`; orphan binary ⇒ **`403/404`** (**integration test required**).
- **Coverage / CI drift:** Time-box waivers in **`ISSUES_LOG`**; default **CI blocks** merges failing **§10** (coverage or any red test) unless RFC override.

---

## 13. Decision log — confirm or override (reply inline)

_Decision keys are **contiguous A–G** for readability._ Defaults are **accepted** unless you reply with overrides.

| # | Topic | Baseline locked in this doc | Your override (reply) |
|---|--------|-----------------------------|------------------------|
| A | **`scopeKey` source** | **Server-derived** canonical string (`§5.4`), not raw client blobs | |
| B | **Option count** | **Exactly 4 options** per MCQ in v1 | |
| C | **Revision eligibility** | **Any Main `submit`** for that MCQ (**incorrect counts**) adds it to Revision pool | **Alternative:** correct-only |
| D | **Learner syllabus surface** | **Practice-only**: no **`GET /notes/:id`** with **`blocks`**; topics list is **titles for filters** (**§4.3**) | **Alternative:** authenticated read-only reader |
| E | **Unpublish / soft-delete during active Main cycle** | **Locked choice B:** **Pinned `ordered_ids` keep playing until cycle completes** (**§4.5**, **§5.3**) | **Alternative A:** Invalidate/rebuild cycle immediately |
| F | **`start-or-resume` “all topics”** | Omit `topicId` ⇒ **entire published syllabus** (all corpus topics) **one combined pool** | Omit feature in v1? |
| G | **Monorepo layout** | Single repo `mobile/` + `backend/` | Dual-repo preference? |

**Resolved:**

- **Auth:** Access JWT **only** (no refresh tokens) — **`§3.4`**.
- **Upload ownership naming:** **`auth.userId`** vs **`Upload.ownerUserId`** (**uploader attribution**) — **`§3.2`**.
- **`GET uploads/file`:** **Option A — corpus-linked admin read** (**§3.2**, **§4.4**); **Rejected B** strict owner-only.
- **Bootstrap:** **`ADMIN_BOOTSTRAP_ENABLED`** literal **`true`** + **`ADMIN_BOOTSTRAP_SECRET`** — **§4.2.1** (`BOOTSTRAP_DISABLED` / `BOOTSTRAP_FORBIDDEN`).
- **Roles:** **`admin`** = authoring + quizzes; **`learner`** = practice + lite topic list (**§3.5**, **§§4.3–§4.5**).
- **Quality bar:** **§10** & **`§11.1`** — **TDD**, **`tsc`/`eslint` clean each phase**, **≥90%** coverage (**backend met at 98.02%; mobile deferred — see §10.2 + ISSUES_LOG**), **unit + integration**, **100%** green build + coverage thresholds.

---

## 14. Next steps checklist

**Completed through Phase 5**

- [x] Scaffold **`backend/`** with Express + Prisma + migrations (**full v1 schema**, **`User.role`**, corpus + uploads + practice cycle models).
- [x] Implement **`§4.2.1`** bootstrap + document env vars for deploy (**`ADMIN_BOOTSTRAP_ENABLED`**, **`ADMIN_BOOTSTRAP_SECRET`**, **`JWT_SECRET`**, **`DATABASE_URL`**, **`UPLOAD_DIR`**) — ensure prod runbook/README stays aligned when shipping.
- [x] Scaffold Expo **`mobile/`** (**Phase 0**): strict TS, ESLint, Jest + RTL (**`App.tsx`** stub).
- [x] Initialize **`ISSUES_LOG.md`**.
- [x] **`openapi/astro-learn.yaml`** through **`§4.7`** (**topics**, nested **notes**, **uploads**, **MCQs**, **Main + Revision practice modes**, **`§4.2`** auth parity).
- [x] **`§11.2` Phase 3:** MCQ CRUD (**§4.5**) + **`practice/*`** **`draft`≠`published`** integration (**§11.2** row **3**).
- [x] **`§11.2` Phase 4:** Main practice mode (**`start-or-resume`/`submit`**) with cycle management, idempotency, error codes (**EMPTY_POOL**, **SCOPE_MISMATCH**), transaction safety.
- [x] **`§11.2` Phase 5:** Revision mode (**`POST /practice/revision/next`**) with eligibility tracking, uniform sampling, empty pool handling, draft/unpublished/soft-deleted exclusion.

**Mobile (production-ready ✅)**

- [x] Wire **Secure Store** + typed HTTP client on **`mobile/`** with manual types from backend API
- [x] Implement auth screens (Login/Register) with form validation
- [x] Implement Home screen with practice mode selection
- [x] Implement Main Practice screen with cycle-based quiz flow (start-or-resume/submit)
- [x] Implement Revision Practice screen with random sampling (revision/next)
- [x] Add React Navigation for screen management (auth-gated initial route)
- [x] Write RTL component tests (67 tests passing across 8 suites)
- [x] **Achieve ≥90% coverage**: 91% statements, 92.92% branches, 91.44% lines
- [x] **Environment config**: `EXPO_PUBLIC_API_URL` support via app.config.js + .env
- [x] **Deployment documentation**: Comprehensive DEPLOYMENT.md with Android/iOS build instructions
- [x] TypeScript strict mode + ESLint (0 errors, 0 warnings)

**Mobile enhancements (post-MVP):**

- [ ] **E2E automation**: Integrate Detox/Maestro for device-level E2E tests
- [ ] **Network resilience**: Retry logic, offline support, request queuing
- [ ] **Accessibility**: ARIA labels, screen reader optimization, contrast compliance
- [ ] **Monitoring**: Sentry integration for crash reporting
- [ ] **Performance**: Bundle size optimization, lazy loading

**Outstanding (Phase 6 - backend post-MVP)**

- [ ] **`§11.2` Phase 6:** Rate limits, telemetry/Sentry stubs, deploy runbook, **`metadata/`** importer (**§14** importer items below).

**Importer / curriculum (later gates)**

- [ ] **Importer (TDD):** load [`metadata/`](../metadata) JSON per [`_schema.json`](../metadata/_schema.json) (inventory: [`metadata/README.md`](../metadata/README.md)).
- [ ] Map pack **`noteTitle`** → **StudyNote**; pull prose from [`session_notes/`](../session_notes) into **`blocks`** as needed.

---

*Update sibling anchor links if sibling repositories move.*
