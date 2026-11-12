# Localization Coverage — en + fr (active scope)

> Generated 2026-05-28. **Active launch scope narrowed to English + French**
> (user decision 2026-05-28). The original 7-language target (en, fr, sw, ar,
> ha, yo, am per `CLAUDE.md` §7) remains the long-term goal; sw/ar/ha/yo/am are
> deferred until translators are engaged — the loader already tolerates missing
> namespaces so partial locales don't break.

## TL;DR (active scope = en + fr)

| Surface | en | fr | Status |
|---|---|---|---|
| Portal | ✅ 298/298 | ✅ **298/298** (28 M-Pesa keys filled 2026-05-28) | ✅ complete |
| Flutter | ✅ 40/40 | ✅ 40/40 | ✅ complete |
| Marketing (Next.js) | ✅ (source copy) | 🟡 no i18n wired (static marketing copy — defer until fr marketing demand) | 🟡 en-only |

**Deferred (need translators):** sw, ar (portal has full key-parity placeholders; Flutter has en/fr/sw/ar scaffolding), and ha/yo/am (portal key-parity present, Flutter scaffolding absent). Not blocking the en+fr launch.

### Per-language release status (feature 11, 2026-11-12)

Key coverage above counts translated strings. It is **not** a language status
and it enables nothing. Feature 11 (`features/feature-11-country-profiles.md`,
Assumptions and Documentation & Support) tracks each language as one of three
statuses:

- `candidate`: named in discovery (BLUEPRINT.md 12.3) only;
- `reviewed`: a country profile plus human review evidence exist;
- `enabled`: admitted by the signed release profile (ADR-007, still PROPOSED).

| Language | BCP 47 | Status | Reviewed evidence | Enabled by release profile |
|----------|--------|--------|-------------------|----------------------------|
| English | `en` | candidate | none recorded | no |
| French | `fr` | candidate | none recorded | no |
| Swahili | `sw` | candidate | none recorded | no |
| Arabic | `ar` | candidate | none recorded | no |
| Hausa | `ha` | candidate | none recorded | no |
| Yoruba | `yo` | candidate | none recorded | no |
| Amharic | `am` | candidate | none recorded | no |

**No language is enabled.** FIRST_SCHOOL_PORTAL_V1 plans English only for the
first school's single country, but even English stays `candidate` until its
profile and human review evidence are recorded and a signed release profile
admits it. The form and location of language review evidence are not yet
specified (open question). The "active scope" wording above
describes translation work, not availability.

### Original 7-language snapshot (historical, 2026-05-28 AM)

| Surface | Locales present | Coverage | Status |
|---|---|---|---|
| Portal | 7/7 ✓ | 96.4% — 28 M-Pesa keys missing in non-English (fr now filled) | — |
| Flutter | 4/7 (en, fr, sw, ar) | 100% within present locales — ha, yo, am scaffolding absent | — |
| Marketing (Next.js) | 1/7 (en only — no i18n wired) | n/a | — |

---

## 1. Portal — `apps/portal/src/i18n/languages/`

Five namespaces × 7 languages.

| Namespace | en | fr | sw | ar | ha | yo | am |
|---|---|---|---|---|---|---|---|
| `common` | 59 | 59 | 59 | 59 | 59 | 59 | 59 |
| `onboarding` | 68 | 68 | 68 | 68 | 68 | 68 | 68 |
| `payments` | **53** | **25** | **25** | **25** | **25** | **25** | **25** |
| `errors` | 14 | 14 | 14 | 14 | 14 | 14 | 14 |
| `pages` | 104 | 104 | 104 | 104 | 104 | 104 | 104 |
| **Total** | **298** | **270** | **270** | **270** | **270** | **270** | **270** |

### Real gap: 28 M-Pesa payment keys

All 6 non-English languages are missing the same set of 28 `mpesa.*` keys added to en after the last translation pass:

```
mpesa.dialog_title                            mpesa.error.invalid_phone_description
mpesa.dialog_description                      mpesa.error.invalid_phone_format
mpesa.waiting_confirmation                    mpesa.error.invalid_amount_title
mpesa.phone_registration_hint                 mpesa.error.invalid_amount_description
mpesa.phone_label                             mpesa.error.invalid_amount_format
mpesa.amount_label                            mpesa.error.initiation_failed
mpesa.close                                   mpesa.error.insufficient_funds_title
mpesa.done                                    mpesa.error.insufficient_funds_description
mpesa.try_again                               mpesa.error.service_unavailable_title
mpesa.cancel                                  mpesa.error.service_unavailable_description
mpesa.sending                                 mpesa.error.generic_title
mpesa.send_prompt                             mpesa.error.generic_description
mpesa.error.timeout_title
mpesa.error.timeout_description
mpesa.error.timeout_description_retry
mpesa.error.invalid_phone_title
```

**Impact**: a Kenyan tenant whose admin uses any language other than English sees the M-Pesa dialog rendered in English (i18next default fallback). Functional, not localized.

**Work to close**: 28 keys × 6 languages = **168 translations**.

### Soft signal: untranslated heuristic

A trivial heuristic flagged a handful of strings that match English verbatim. Most are intentional (brand names, status codes, currency abbreviations). Spot-check before re-translating.

| ns | fr | sw | ar | ha | yo | am |
|---|---|---|---|---|---|---|
| common | ~6 | ~1 | ~1 | ~2 | ~1 | ~1 |
| pages | ~3 | 0 | 0 | ~1 | 0 | 0 |

---

## 2. Flutter — `apps/flutter/lib/l10n/`

Single ARB per language. 40 keys covering core daily-product strings (attendance, grades, messages, timetable, settings, offline, sync, retry, etc.).

| Locale | File | Keys |
|---|---|---|
| English | `app_en.arb` | 40 |
| French | `app_fr.arb` | 40 |
| Swahili | `app_sw.arb` | 40 |
| Arabic | `app_ar.arb` | 40 |
| **Hausa** | **missing** | 0 |
| **Yoruba** | **missing** | 0 |
| **Amharic** | **missing** | 0 |

### Work to close

1. Add `app_ha.arb`, `app_yo.arb`, `app_am.arb` (copy `app_en.arb`, translate values).
2. Update `flutter gen-l10n` config (`l10n.yaml`) so the generator emits `AppLocalizationsHa`, `AppLocalizationsYo`, `AppLocalizationsAm`.
3. Register the new `Locale`s in `supportedLocales` (`MaterialApp`).
4. Verify `flutter gen-l10n` round-trips clean (no untranslated_message warnings).

**Work to close**: 40 keys × 3 languages = **120 translations** + 4 build-config edits.

### Note on locale code conventions

Hausa (`ha`), Yoruba (`yo`), and Amharic (`am`) all have ISO 639-1 codes and are widely supported by translation services. Yoruba has tonal diacritics — translators must be sourced who can handle them correctly (`á à ọ ọ̀ ò ó ẹ ẹ̀ ẹ́`).

---

## 3. Marketing (Next.js) — `apps/marketing/src/`

**No i18n is configured.** Every UI string in `app/page.tsx`, `app/pricing/page.tsx`, `app/features/page.tsx`, `app/contact/page.tsx`, `app/privacy/page.tsx`, `app/terms/page.tsx`, and the shared `components/*.tsx` is hardcoded English.

### Implication

For 54-country reach across francophone (W/Central Africa), arabophone (N Africa + Sudan), swahilophone (E Africa), and other regions, monolingual English marketing is a measurable conversion gap. Schools in Senegal, Côte d'Ivoire, DRC, Cameroon, Morocco, Egypt, Ethiopia, etc. will not navigate an English-only sales funnel.

### Recommended approach

Next.js App Router has first-party i18n via [`next-intl`](https://next-intl-docs.vercel.app/) (or `next/intl` which is now built-in for App Router as of Next 15+). The pattern:

1. Add `apps/marketing/src/i18n/` mirroring the portal's 5-namespace layout.
2. Configure middleware to redirect `/` → `/en`, `/fr`, `/sw`, etc. based on `Accept-Language` + cookie.
3. Reuse portal translation JSONs where keys overlap (`common`, `errors`).
4. Add a `marketing` namespace for hero/pricing/features-page-specific strings.
5. SEO: emit `<link rel="alternate" hreflang="...">` per locale via the App Router metadata API.

### Work to close

- Setup (1 task): wire `next-intl` + middleware + reuse portal common/errors.
- Translation (1 task per page × 7 languages): roughly 60–80 strings per page × 7 pages × 7 languages = ~3000 translations. Smaller after reuse-from-portal.

---

## 4. Combined work to reach full 7-language compliance

| Surface | What | Translations | Notes |
|---|---|---|---|
| Portal | Backfill 28 M-Pesa keys × 6 languages | 168 | quickest win |
| Flutter | Create 3 new ARBs + scaffolding | 120 + config | tonal diacritics for Yoruba |
| Marketing | Wire next-intl + translate 7 pages × 7 languages | ~3000 (less with reuse) | SEO-critical |

**Total**: ~3300 translations across three surfaces. Realistic only with translation services (DeepL for fr, professional translators for ha/yo/am).

---

## 5. Verification commands

```bash
# Portal — re-count keys per locale per namespace
bash scripts/q10-inventory.sh   # also runs i18n check (TBD: add l10n-check.mjs)

# Flutter — re-generate localizations and assert no warnings
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter gen-l10n

# Marketing — none today (no i18n wired)
```

A future `scripts/l10n-check.mjs` could ratchet a gate: fail PR if `en` adds keys without all 6 other locales gaining the same keys.

---

## 6. Why this matters for launch

CLAUDE.md §7 ("African Context Is Not Optional") mandates 7 languages. The current state — Portal 96.4% (single gap), Flutter 57% locale coverage, Marketing 14% — is not at the bar.

Practical launch sequence:

1. **Pre-pilot (now → first tenant)**: close the 28-key M-Pesa gap in portal. Decide marketing strategy: ship English marketing for the pilot, queue full-language for after the pilot validates the product. Flutter 4/7 is acceptable for early Kenyan/Tanzanian/East-African pilot (Swahili + English + Arabic + French covers Kenya/Tanzania/Uganda/Rwanda/Burundi/DRC/Cameroon).

2. **Pilot expansion (W. Africa rollout)**: add Hausa, Yoruba (Nigeria) and French marketing (Senegal, Côte d'Ivoire).

3. **N. Africa expansion**: full Arabic marketing + RTL polish.

4. **Ethiopia expansion**: Amharic across all three surfaces.

The portal 28-key M-Pesa gap and Flutter ha/yo/am scaffolding are the actionable items now. Marketing i18n is a strategic call to be made before any non-anglophone pilot.
