# Family to Family — Project Context (read this first)

> Orientation doc for any AI/dev session picking up this repo. It explains **what
> this product is, why it exists, how it's built, and how to work in it**. If a
> detail here disagrees with the code, trust the code and update this file.

---

## 1. What this is (business value)

**Family to Family** (UA: «Сім'я — Сім'ї») is a web platform that connects the
**families of Ukrainian military servicemen** — especially children who have lost,
or are waiting for, a parent — with **donors** and **support organizations**.

The core promise and the three problems it solves:

| Problem | How the platform solves it |
|---|---|
| Soldiers' families have no easy way to reach people who want to help | Every verified family gets a **public profile**: story, photos, children, specific needs |
| Donors can't find *real, vetted* families | A curated, browsable list **organized by category of need**, gated by admin approval |
| Donors distrust intermediaries handling money | **The platform never touches funds** — donations go *directly* to the family (Monobank, PrivatBank, PayPal, SWIFT). We only facilitate the connection and record a pending donation for tracking |
| Organizations want to give in-kind (food, essentials), not just cash | A dedicated **organization contact / partnership flow** |

Trust is the whole product. The funnel is: **family registers (UVR-gated) →
builds profile → admin approves → public card appears → donor browses → donor
transfers money directly to the family.**

The authoritative business spec is **`docs/family-platform-spec.md`** — roles,
the universal login popup, the family profile sections + field limits, the
draft→pending→approved→rejected lifecycle, payment methods, and privacy rules.
Read it before changing any product behavior.

---

## 2. Critical context: this repo has TWO identities

This is the single most important thing to understand before editing.

The repo was **scaffolded from [Design OS](https://buildermethods.com/design-os)**,
a product-planning/design tool by Builder Methods. It then **became the actual
product**. So two codebases live side by side:

### (A) The real product — "Family to Family" — what ships
- **Entry point:** `index.html` → **`src/main.tsx`** (the React Router app users hit).
- **Routes:** `src/product/*Route.tsx` — each wires a UI section to Supabase data.
- **UI sections:** `src/sections/*/components/` — props-based, styled components.
- **Shell:** `src/shell/components/` — `AppShell`, `AuthButton`, `LoginModal`, `UserMenu`.
- **Data/auth:** `src/lib/` (`supabase.ts`, `family.ts`, `familyMapper.ts`, `familyOptions.ts`), `src/hooks/useAuth.ts`.
- **Backend:** Supabase (`supabase/schema.sql`).
- **Product definition (the design source of truth for sections):** `product/` — each
  `sections/<name>/` has `spec.md`, `data.json` (sample/fallback data), `types.ts`.

### (B) The Design OS authoring tool — legacy, NOT shipped
- **Entry point:** `src/design-main.tsx` → `src/lib/router.tsx` (not referenced by `index.html`).
- **Its UI:** most of `src/components/` (`ProductPage`, `SectionPage`, `ExportPage`,
  `DataShapePage`, etc.), `src/components/ui/` (shadcn/Radix primitives), the
  `*-loader.ts` files in `src/lib/`, `src/types/product.ts`, `src/types/section.ts`.
- **Its docs (describe the *tool*, not our product):** `agents.md`, `README.md`,
  `docs/getting-started.md`, `docs/usage.md`, `docs/export.md`, `.claude/commands/design-os/*`.
- **Its output artifacts:** `product-plan/` (an export bundle) and `product-plan.zip`.

> **Rule of thumb:** if you're building features for Ukrainian families/donors,
> you live in `src/main.tsx`, `src/product/`, `src/sections/`, `src/shell/`,
> `src/lib/`, and `supabase/`. Treat `src/design-main.tsx`, `src/components/` (the
> Design OS pages), `agents.md`, and `product-plan/` as scaffolding/heritage — don't
> mistake `agents.md`'s "this is a planning tool" framing for *our* product.
> The `product/` folder is still live: routes import its `data.json` and `types.ts`.

---

## 3. Technology stack

- **React 19** + **TypeScript ~5.9** (strict), **Vite 7** bundler.
- **react-router-dom 7** — `createBrowserRouter`, all product routes lazy-loaded in `src/main.tsx`.
- **Tailwind CSS v4** via `@tailwindcss/vite` — **no `tailwind.config.js`** (v4 is
  config-less here). A lot of the warm/brand styling is done with **inline
  `style={{...}}` using raw `oklch(...)` values**, not utility classes (see §5).
- **Radix UI** primitives + **shadcn-style** wrappers in `src/components/ui/`,
  `lucide-react` icons, `class-variance-authority` + `clsx` + `tailwind-merge` (`cn()` in `src/lib/utils.ts`).
- **Supabase** (`@supabase/supabase-js` v2) — Postgres + Auth (email/password + Google
  OAuth) + Storage. Client in `src/lib/supabase.ts`.
- **Deploy:** Vercel SPA — `vercel.json` rewrites everything to `/index.html`.
- **Path alias:** `@` → `src/` (note routes also use `@/../product/...` to reach `product/`).
- **Fonts:** DM Sans (primary) + Lora, loaded in `index.html`.

### Commands
```bash
npm run dev      # vite dev server on :3000
npm run build    # tsc -b && vite build
npm run lint     # eslint
npm run preview  # preview the production build
npm run import:families      # scripts/import-families.mjs  (seed data into Supabase)
npm run import:families:v2   # scripts/import-families-v2.mjs
```

### Environment (`.env.local`, not committed)
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — client (browser).
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only, used by the `scripts/` importers. **Never** expose to the browser.

---

## 4. Architecture & data flow

### Routes (`src/main.tsx`)
| Path | Route component | Purpose |
|---|---|---|
| `/` | `LandingPageRoute` | Two CTAs: "I need help" / "I want to help" |
| `/browse` | `DonorBrowseRoute` | Browse approved families by category, donate |
| `/family/:id` | `FamilyProfileRoute` | Public family page |
| `/register` | `FamilyRegistrationRoute` | UVR-gated family sign-up |
| `/family-dashboard` | `FamilyDashboardRoute` | Family builds/edits its profile (CV) |
| `/account` | `DonorAccountRoute` | Donor cabinet: who they helped + totals |
| `/admin` | `AdminRoute` | Admin reviews/approves families & donations |

### The route pattern (important — follow it)
Each `src/product/*Route.tsx` is the **integration layer**: it talks to Supabase,
maps rows to the UI's prop shapes, and renders a **presentational section component**
from `src/sections/` wrapped in `<AppShell>`. Sections are **props-only** — they
never import Supabase or `data.json` directly. Concrete pattern, see
`DonorBrowseRoute.tsx`:
1. Fetch from Supabase in `useEffect`.
2. **Fall back to `product/sections/.../data.json` sample data** if the query fails
   or returns zero rows (so the UI always renders something). This sample data is
   also what the Design OS designs were built against.
3. Map DB rows → UI types via `src/lib/familyMapper.ts`.
4. Pass `locale` (`'uk' | 'en'`) and callbacks down. The app is **bilingual UA/EN**;
   `uk` is the default.

### Auth (`src/hooks/useAuth.ts`)
- Reads the Supabase session, then loads/creates a `profiles` row.
- Roles: **`donor` | `family` | `admin`** stored on `profiles.role`.
- New sign-ups default to `donor`, **unless** a family-registration intent is in
  `localStorage` (key `familyRegistration`, see `src/lib/family.ts`) → then `family`.
  This handles the "family confirms email, comes back, finish creating their record" flow.

### Family lifecycle (the heart of the trust model)
`draft → pending → approved → rejected` on `family_profiles.registration_status`.
- Families edit in `/family-dashboard` (`FamilyProfileEditor`); `saveDraft` keeps
  `draft`, `submitForReview` flips to `pending` + `cv_submitted: true`.
- **Only `approved` + `cv_submitted` families are queried publicly** (`DonorBrowseRoute`).
- Admins approve/reject in `/admin` (`FamiliesReview`); rejection can carry a
  `rejection_note` the family sees.

### Donations
- `donations` rows are inserted with `status: 'pending'` and the donor's email (or null
  for anonymous). The platform **never moves money** — it only records the intent and
  computes per-family monthly funding totals (sum of `approved` donations this month).
- Admins confirm donations (`DonationsReview`).

### Supabase schema & security (`supabase/schema.sql`)
- Tables: `profiles`, `family_profiles`, `donations` (pre-existing; the schema file
  extends them idempotently). The file documents what already existed vs. what it adds.
- **RLS is the security boundary.** Public can `select` only `approved` families;
  families manage their **own** row (`user_id = auth.uid()`); admins manage everything
  via the `is_admin()` SECURITY DEFINER function.
- **Storage buckets:** `family-photos` (**public** — gallery, first photo is the card
  hero) and `family-documents` (**private** — scans of documents, accessed only via
  short-lived signed URLs by the owning family or an admin). Document privacy is a
  hard requirement (see spec §7).
- `family_profiles` carries structured + JSONB columns: `children`, `family_members`,
  `gallery_photos`, `documents`, `payment_methods`, bilingual `story_uk`/`story_en`,
  defender (`member_*`) fields. `FamilyDashboardRoute.tsx` has the canonical
  `rowToForm`/`formToRow` mapping between DB rows and the editor's form shape.

---

## 5. Design language & development approach

### Visual identity (do not "corporate-ize" it)
The full brief is **`product/design-approach.md`** and the saved memory
`project-design-direction.md`. Essence: **warm, human, alive, Ukrainian-anchored** —
"a warm hug that also says we've got this." **Reject** cold neutrals, corporate
minimalism, generic cards. **Embrace** bold color blocks, photos that break the grid,
folk/sunflower decorative elements.

Palette (used as raw `oklch` literals throughout the code):
- Ukrainian blue `oklch(0.42 0.175 260)` — primary/trust (headers, primary buttons).
- Sunflower gold `oklch(0.83 0.18 88)` — secondary/highlights.
- Warm coral `oklch(0.68 0.20 24)` — accent / donate CTAs / emotional emphasis.
- Warm cream `oklch(0.985 0.012 75)` — base background (not white).
- Deep navy `oklch(0.18 0.055 261)` — body text (not black).

> The **user owns visual design decisions** — propose, don't impose aesthetics
> (memory: `feedback-design-ownership.md`). Match the existing inline-`oklch` styling
> idiom when editing section components.

### How features get built
- **Props-based sections, integration in routes.** Keep Supabase/data wiring in
  `src/product/*Route.tsx`; keep `src/sections/*` presentational and prop-driven.
- **Sample data first.** `product/sections/<name>/data.json` is both the design
  fixture and the runtime fallback — keep its shape in sync with `types.ts`.
- **Bilingual everything** — every user-facing string needs `uk` + `en`; `uk` is default.
- **Tailwind v4 only**, no v3 patterns, no `tailwind.config.js`.
- **Idempotent SQL** — schema changes go in `supabase/schema.sql` as re-runnable
  `drop ... if exists` / `add column if not exists` blocks.

### Where things are documented
- `docs/family-platform-spec.md` — **the product spec** (authoritative for behavior).
- `product/product-overview.md`, `product/product-roadmap.md` — vision & 5 sections.
- `product/sections/<name>/spec.md` — per-section requirements + UI behavior.
- `product/design-approach.md` — visual/design brief.
- Memory index at `.claude/.../memory/MEMORY.md` — landing-page content rules,
  design ownership, design direction.

---

## 6. Gotchas / non-obvious things

- **Don't follow `agents.md` as if it described our product** — it describes the
  Design OS *tool* the repo was scaffolded from. This file (`PROJECT-CONTEXT.md`) is
  the product-level orientation.
- `package.json` `name` is still `"design-os"` and version `0.0.0` — heritage, ignore.
- There are duplicate-looking component files (e.g. a section's root `.tsx` preview
  wrapper vs. `components/<Name>.tsx`). The **`components/` version is the real one**
  used by product routes; the root wrapper is a Design OS preview artifact.
- The platform **records but never transfers money**. Any feature implying the
  platform holds/forwards funds is out of scope and against the trust model.
- Family **document scans are private** — never render them publicly or via public URLs.
- Routes reach into `product/` with the `@/../product/...` import — that crosses the
  `src` boundary intentionally to reuse the design-time types and sample data.
- `git` default branch is `main`; product work has been landing via feature branches
  (current: `feat/realese-prep`).
