# Family to Family — Authentication & Personal Pages (Business Spec)

> Status: draft for review. Field limits and payment methods marked **(refine)** are
> sensible defaults — adjust freely. This document describes *what* the product does
> from a business perspective; the implementation plan lives in the dev plan file.

## 1. Goals

1. One universal **«Увійти»** entry point that serves both **donors** and **families**
   through a single popup with a role switcher.
2. **Donors** can register (email+password or Google) and get a **personal cabinet**
   showing whom they helped and how much — but can still **donate anonymously** without
   any account.
3. **Families** get a real account (gated by their UVR code) and a **personal page**
   where they build their profile (documents, children, info about the defender,
   birthdays, photos, payment methods). Submitting generates their **family card** and
   **family page**, which stay **inactive until an administrator approves** them.
4. Donors can transfer money **directly** to a family via several methods
   (Monobank, PrivatBank, PayPal, SWIFT), opening the relevant app where technically
   possible.

## 2. Roles

| Role | How they sign in | What they get |
|------|------------------|---------------|
| **Anonymous visitor** | — | Browse families, donate without an account. |
| **Donor** | Email+password or Google | Personal cabinet «Мій кабінет» with donation history & totals. |
| **Family** | Email+password, **UVR-gated** at registration | Personal page «Кабінет родини» to build/edit their profile. |
| **Admin** | Email+password (existing) | Review & approve families; review donations. |

A person's role is stored on their `profiles` row (`donor` / `family` / `admin`).

## 3. Universal login popup

- Header switcher: **Донатер** / **Родина**.
- **Донатер** tab:
  - Toggle **Вхід / Реєстрація** (email + password).
  - Button **«Продовжити з Google»** (Google OAuth).
- **Родина** tab:
  - **Вхід** (email + password) for already-registered families.
  - **«Зареєструвати родину»** → opens the existing UVR registration flow (which now
    also creates the family's email+password account).

Anonymous donation is never blocked by this popup.

## 4. Donor cabinet (`/account`)

Shows, for the signed-in donor (matched by their account email):
- **Total given** (sum of their donations) and number of families helped.
- A list of **families they supported**: family name/photo, category, amount given,
  donation status (pending / approved), date, and a link to the family page.
- Anonymous donations made before signing in are not attributed (no account to link to).

## 5. Family registration & personal page

### 5.1 Registration (UVR-gated)
1. Family starts at **«Зареєструвати родину»** and completes the existing UVR step
   (gets their code from the UVR registry).
2. They set **email + password** → a real account is created with role `family`,
   linked to a new family profile in status **draft**.

### 5.2 Personal page sections (`/family-dashboard`)
Each text field has a limit so cards/pages stay consistent **(refine)**:

- **Історія родини / Family story** — bilingual (uk/en), **300–1500 chars** each.
- **Потреби / Needs** — pick from the standard list (housing, groceries, medical,
  school, clothing, psychology, utilities, rehab) + one custom need.
- **Інформація про захисника** (the fallen / missing / captured / wounded / serving
  parent), structured:
  - Status: died / missing / prisoner / wounded / active.
  - Full name **(≤100)**, rank/position **(≤60)**.
  - Date of birth; event date (date of death / going missing / capture) where relevant.
  - Short bio **(≤600 chars)**.
- **Діти / Children** — for each child: name **(≤60)** + date of birth (age is computed
  for the card).
- **Члени родини та дні народження** — other family members: name, relation, date of birth.
- **Фотографії** — **4–5 photos required**, JPEG/PNG/WebP, ≤5 MB each, min 800px;
  the **first photo is the card hero** **(refine)**.
- **Скани документів** — PDF/JPG/PNG, ≤10 MB each, up to 6. **Private: visible only to
  the family and administrators** (never shown publicly).
- **Способи підтримки / Payment methods** — at least one required to submit (see §6).

### 5.3 Lifecycle & approval
`draft` → (family submits «Подати на перевірку») → `pending` → admin **approves**
(`approved`) or **rejects** (`rejected`, with an optional note the family can see).

- A family can submit for review only when required fields are filled: ≥4 photos,
  ≥1 payment method, story, needs, and defender info.
- **Only `approved` families appear publicly** (browse + family page). While draft /
  pending / rejected, the card/page are not shown to donors; the family sees a live
  **preview** of how their card/page will look.
- On approval the card is populated into its **category** automatically.

## 6. Direct-transfer payment methods

A family can add any of these; donors see them on the donation step:

| Method | Stored value | Donor experience |
|--------|--------------|------------------|
| **Monobank jar (банка)** | `send.monobank.ua/jar/...` URL | Link opens Monobank app/web → smooth. |
| **Monobank card** | Card number | Copy to clipboard. |
| **PrivatBank card** | Card number | Copy to clipboard. |
| **PrivatBank «конверт»** | Envelope link / number | Open link if URL, else copy. |
| **PayPal** | `paypal.me/...` (or email) | Link opens PayPal → smooth. |
| **SWIFT** | Bank name, IBAN, SWIFT/BIC, holder | Details shown to copy for a manual bank transfer. |

**Reality note:** only URL-based methods (Monobank jar, PayPal, PrivatBank envelope
link) can *auto-open* an app. Plain card numbers and SWIFT details are **copy-only** —
there is no universal deep link to pre-fill an arbitrary bank transfer. We surface a
prominent "copy" action plus clear instructions for those.

The platform records a **pending donation** for tracking/jar progress; the actual money
moves directly between donor and family. Admins later confirm donations (existing flow).

## 7. Privacy & data handling

- **Document scans** are stored in a **private** bucket; only the owning family and
  admins can access them (via short-lived signed URLs). They are never public.
- Photos, story, needs, defender info, children's first names/ages, and payment methods
  are **public on approval** (this is the point of the card/page).
- Date-of-birth fields drive age display; full birth dates of adults are used internally
  (e.g., for greetings) and shown publicly only where the family/admin intends.

## 8. Out of scope / later

- Editing an approved profile re-enters `pending` for re-approval (future refinement).
- Recurring/automated payments — out of scope; transfers are direct.
- Organization partnership flow — tracked separately.
