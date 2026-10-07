# OWNER-UX-001 — Screens, devices, networks, language and accessibility

| Field | Value |
| --- | --- |
| Decision IDs | `PRODUCT_SPEC.md` row `OWNER-UX-001`; `docs/architecture/specs/UX_SPEC.md` sections 9-11; census LB-24 |
| Accountable | Product, design, accessibility and localization owners (the owner) |
| Status | OPEN |
| Unblocks | Design and state specs, accessibility passes and measured budgets for every enabled screen (LB-24); the PWA setting; the attendance surface exception in profile section 4 |

## Questions

1. Which screens ship, on which devices and networks, in which language, at
   which accessibility target, and with or without a service worker?
2. **Does daily attendance run in the portal for this cohort?** The surface
   table in `CLAUDE.md` routes daily attendance to the native app, and
   `docs/architecture/ROUTE_CLASSIFICATION.md` classes `/teacher/attendance` as
   `APP` (phone app, mobile-first and offline-capable). Owner mandate D3.6
   makes the first cohort portal-only and says Android follows after launch. It
   does not decide whether attendance ships in the portal in the meantime.

## Facts

- Before an enabled screen is built or changed, its workflow, wireframe, state
  model and accessibility notes are versioned and reviewed (`BP-UX-DOC-001`).
- Critical journeys are measured on a current, obtainable low-end Android
  device and an adverse network (`CLAUDE.md` rule 7). No fixed time, size or
  data budget is approved yet (`UX_SPEC.md` section 9).
- The basis available for portal attendance is the "profile-approved
  supplemental access when native apps are unavailable" that `CLAUDE.md` gives
  the portal (its PWA-fallback row). The draft profile would use it in a
  browser with PWA mode off.

## Options for question 1

| Option | Consequence |
| --- | --- |
| **A. Minimal matrix** | Screens: only those that map to profile list A. Desktop: current Chrome or Edge on Windows 10/11 laptops. Phone: current Chrome on one named, purchasable low-end Android model. Networks: the school's connection plus one constrained mobile profile whose thresholds come from measurement. English only. WCAG 2.2 AA. No service worker |
| B. A plus a second language | Needs a reviewed translation receipt (`BP-AFR-LOCALE-001`) |
| C. A plus iOS Safari | Another browser engine to test on every enabled screen |
| D. Asset-only service worker instead of none | Faster repeat loads; must cache no business data or API responses (census LB-18) |

## Options for question 2

| Option | Consequence |
| --- | --- |
| **P. Portal attendance as profile-approved supplemental access** | Attendance (profile list A rows 23 to 28) ships in the portal, online-only, and teachers will often use phones, so it is measured on the named low-end Android phone. The native app stays the target surface; the exception ends when the app ships for the school |
| N. No attendance until the native app | List A loses rows 23 to 28. The cohort starts with setup, grades, fees and reports, and attendance waits for Android after launch. The pilot's measurement instrument (`BP-PILOT-OUTCOME-001`, attendance) is then unavailable |

## Recommendation

1. **Option A.** Pick the Android model when measurement starts, buy one, and
   record its specification with the results. Add B, C or D only if the
   school's staff need them.
2. **Option P.** Attendance is the daily journey the school needs most, and
   `CLAUDE.md` already allows profile-approved supplemental portal access while
   native apps are unavailable. The online-only boundary, the measured phone
   and the end of the exception when the app ships keep it from becoming the
   mobile strategy.

## Until decided

No performance, localization, device or accessibility claim beyond what is
tested (`OWNER-UX-001`). Attendance stays in profile list A as a proposal only.

## How to answer

"UX: Option A, phone model _x_ (add B, C or D if needed); attendance: Option P."
