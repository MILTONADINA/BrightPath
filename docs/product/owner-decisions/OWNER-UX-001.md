# OWNER-UX-001 — Screens, devices, networks, language and accessibility

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-UX-001`; `docs/architecture/specs/UX_SPEC.md` sections 9-11; census LB-24 |
| Accountable | Product, design, accessibility and localization owners (the owner) |
| Status | OPEN |
| Unblocks | Design and state specs, accessibility passes and measured budgets for every enabled screen (LB-24); the PWA setting |

## Question

Which screens ship, on which devices and networks, in which language, at which
accessibility target, and with or without a service worker?

## Facts

- Before an enabled screen is built or changed, its workflow, wireframe, state
  model and accessibility notes are versioned and reviewed (`BP-UX-DOC-001`).
- Critical journeys are measured on a current, obtainable low-end Android
  device and an adverse network (`CLAUDE.md` rule 7). No fixed time, size or
  data budget is approved yet (`UX_SPEC.md` section 9).
- Teachers will mark attendance in the portal from phones, because the native
  app follows after launch (owner mandate D3.6).

## Options

| Option | Consequence |
| --- | --- |
| **A. Minimal matrix** | Screens: only those that map to profile list A. Desktop: current Chrome or Edge on Windows 10/11 laptops. Phone: current Chrome on one named, purchasable low-end Android model. Networks: the school's connection plus one constrained mobile profile whose thresholds come from measurement. English only. WCAG 2.2 AA. No service worker |
| B. A plus a second language | Needs a reviewed translation receipt (`BP-AFR-LOCALE-001`) |
| C. A plus iOS Safari | Another browser engine to test on every enabled screen |
| D. Asset-only service worker instead of none | Faster repeat loads; must cache no business data or API responses (census LB-18) |

## Recommendation

**Option A.** Pick the Android model when measurement starts, buy one, and
record its specification with the results. Add B, C or D only if the school's
staff need them.

## Until decided

No performance, localization, device or accessibility claim beyond what is
tested (`OWNER-UX-001`).

## How to answer

"UX: Option A, phone model _x_" (add B, C or D if needed).
