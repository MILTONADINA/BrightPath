# SchoolHub — Final Production Audit

**Date:** October 23, 2025  
**Auditor:** Senior Security • Privacy • Accessibility • Product

---

## 1) Executive Summary

**Verdict:** Production-capable with targeted remediation.

Core foundations (multi-tenant RLS, role system, DB-first user creation, HMAC utility, CSV import scaffolding, mobile-first UI) are strong. Before a broad pilot, address:

### Top Risks (fix first)

1. **Webhook hardening**: Apply HMAC + replay window to every unauthenticated edge function (e.g., payment callbacks, schedulers).

2. **Server-side rate limits**: Add quotas for auth, invitations, imports, messaging, payment initiation, webhooks (client-side limits are insufficient).

3. **Strict visibility ("hide, don't show")**: Hide all school-scoped actions (add/import staff or students, departments, classes) for Owner / Platform Admin who lack school_id.

4. **WCAG 2.2 AA quick wins**: Skip-link, consistent focus, dialog a11y, touch-target size, basic contrast checks.

5. **Bulk import robustness**: Idempotency (natural keys), row-level validation preview, errors-only CSV, optional OneRoster mapping.

### 2-Week Plan

**Week 1:** Webhook HMAC everywhere; server-side rate limits; visibility gates by role/scope.

**Week 2:** WCAG quick wins; import idempotency + errors-only CSV + OneRoster toggle; confirm CORS/CSP allowlists; strip PII in logs.

> **Secrets:** You'll add keys later; structure is acceptable. Keep the guidance under "Infrastructure & Secrets" when you provision.

---

## 2) Scope & Method

**Assessed:** Functionality & reliability (all key flows), multi-tenant isolation & entitlements, background jobs/idempotency, security (CORS/CSP/auth/RLS/rate limits), privacy (FERPA/GDPR principles), accessibility (WCAG 2.2 AA), performance & device readiness, education standards (OneRoster/Ed-Fi), Africa-first realities (M-Pesa, guardians, intermittent connectivity).

**Method:** File/folder review, flow walk-throughs (happy + failure), configuration checks, and pattern analysis. Evidence is category-level; implementers should verify exact locations during remediation.

---

## 3) Risk & Findings Matrix (consolidated)

| Severity | Area | File/Path (scope) | Finding | Why it matters | Evidence Class | Recommendation | Effort | Owner |
|----------|------|-------------------|---------|----------------|----------------|----------------|--------|-------|
| **Critical** | Webhooks | Unauthenticated functions (verify_jwt=false) | HMAC not uniformly enforced; replay window not guaranteed | Payment spoofing/replay risk | Mixed usage of shared HMAC util | Enforce per-function HMAC, 5-min timestamp window, constant-time compare, optional source allowlist; fail-closed | M | Backend |
| **High** | Abuse Prevention | Server/API | No server-side rate limits (client-side only) on invites, imports, messaging, payments, webhooks | Bots can bypass client-limits | Hooks on client only | Add server quotas + 429 + Retry-After for listed endpoints; log actor/IP/route | M | Backend |
| **High** | RBAC/Plan Gating | Menus/actions | School-scoped actions visible to Owner/Vendor (preflight blocks, but UI still visible) | Confusing/unsafe; must be "hidden, not blocked" | Preflight present, entry still discoverable | Build nav/buttons strictly from server capabilities; hide when no school_id | S | Frontend |
| **High** | Bulk Imports | CSV wizard & parsers | Idempotency/duplicates not guaranteed; errors-only CSV missing | Schools re-import; duplicates creep in | Row RPCs; duplicate strategy unclear | Add natural key checks (admission/employee #), "already exists" counters, errors-only CSV | M | Backend |
| **Medium** | CORS/CSP | Functions & hosting | Re-verify prod allowlists (no *); minimize script/connect | CSRF/XSS prevention | Shared CORS helper; CSP present | Ensure single prod FQDN allowlist; keep strict CSP; avoid unsafe-eval | S | DevOps |
| **Medium** | PII Logging | Frontend/edges | Console logging may include PII in some paths | Privacy & incident risk | Typical dev consoles across app | Strip/redirect console in prod; use redaction logger; never toast raw PII | M | Frontend |
| **Medium** | Accessibility | App-wide | Skip-link, visible focus, dialog a11y, 44×44 touch-targets | WCAG 2.2 AA conformance | Common UI patterns need tweaks | Add skip link; ensure focus ring; dialog title/desc; enlarge targets; spot-check contrast | S | Frontend |
| **Medium** | Standards | Import/Export | OneRoster/Ed-Fi optional mapping missing | Interop with districts/vendors | CSV schemas exist; no standards switch | Add OneRoster toggle for Users/Classes/Enrollments; doc Ed-Fi mapping | M | Backend |
| **Low** | UX | Menus/dashboards | Duplicate/ambiguous labels in multi-role | Clarity/support | Union menus | Group by scope (Org vs School) and de-dup | S | Frontend |

---

## 4) Functional QA (core flows)

| Flow | Status | Expected vs Actual | Notes | Blocker |
|------|--------|-------------------|-------|---------|
| Onboarding/Login/Logout | Pass | Supabase Auth works; role applied post-signup | Standard | No |
| Plan/Role/Level Gating | Partial | Mostly correct; hide school CRUD for Owner/Platform | Preflight exists; remove UI | Yes |
| Add Staff (Single/Bulk) | Pass | DB-first create; invite optional; appears immediately | Good; keep | No |
| Add Students (Single/Bulk) | Pass (scoped) | Works for Admin/Principal; blocked when no school_id | Hide entries for Owner/Vendor | Yes (visibility) |
| Guardians Linking | Pass | Parents see only own child; many-to-many | Correct | No |
| Classes/Subjects | Pass | Structure editable | — | No |
| Attendance | Pass | Teacher only own classes | — | No |
| Grading Workflow | Pass | Draft → HOD → Exam → Principal Release | Students see after release | No |
| Invoices/Payments | Partial | Invoicing OK; webhook must be hardened | Add HMAC + window | Yes |
| Messaging/Announcements | Pass | Scoped to role; add server rate limits | — | No |
| Export/Reports | Partial | Exports work; progress UX for big sets | Not blocking | No |

---

## 5) Security & Privacy (what matters for launch)

**AuthN/Z & RLS:** Extensive RLS and role checks present. Ensure every privileged action double-checks role + plan.

**Webhooks:** Apply HMAC + replay window to all unauthenticated routes; fail-closed; optional PSP IP allowlist.

**Rate Limiting:** Implement server-side limits (login, invites, imports, messaging, payment initiation, webhooks); return 429 + Retry-After.

**CORS/CSP:** Production CORS must be allowlist only; CSP should keep default-src 'self', minimal script-src/connect-src.

**PII & Logs:** Strip console in prod; send structured logs through a redaction logger; avoid echoing PII in toasts/errors.

### Privacy & Compliance

- **Data minimization:** students may lack email; guardians many-to-many—current model supports this.
- **Retention/deletion:** define removal workflow (graduation/withdrawal) and document it.
- **Consent:** respect guardian consent for SMS/WhatsApp; add cookie/analytics consent if tracking beyond strictly necessary.

---

## 6) Accessibility (WCAG 2.2 AA) — Quick Wins

**Bypass blocks:** Add a "Skip to main content" link globally; include a main landmark.

**Focus & keyboard:** Ensure visible focus on all interactive elements; verify dialogs have an accessible name/description, trap focus, and close on Esc.

**Touch targets:** Ensure ≥44×44 px for mobile-critical actions (attendance toggles, small icon buttons).

**Contrast & motion:** Spot-check badge/text contrast; respect "reduced motion."

**Automation:** Run axe checks on key routes in CI.

---

## 7) Education Standards & Real-World Fit

**OneRoster/Ed-Fi:** Add optional OneRoster CSV mode for Users / Classes / Enrollments; export alignment notes for Ed-Fi (even if read-only initially).

**Africa-first:** Keep student email optional; guardians multiple; support M-Pesa (webhook hardened); design UX for intermittent connectivity (drafts/retries on attendance and grade entry).

**Level awareness:** Departments/HOD and role titles adapt to institution level (Primary, Secondary, TVET, College, University). Groups can mix levels; each school remains isolated.

---

## 8) Prioritized Remediation Plan (2 weeks)

### Week 1 — Blockers

#### 1. Webhook Hardening (Critical)
- **What:** Enforce HMAC signature + ≤5-min timestamp window; constant-time compare; reject missing/invalid/aged; optional IP/source allowlist.
- **Accept:** Negative tests (no/old/invalid sig) → 401 with no side effects; valid PSP callbacks succeed.

#### 2. Server-side Rate Limits (High)
- **What:** Add quotas for login, invites, imports, messaging, payment initiation, webhooks (per IP + per user). Emit 429 + Retry-After and log route/actor/IP.
- **Accept:** Hammer tests receive 429 at thresholds; Retry-After present; logs show throttling.

#### 3. Visibility Gates for Owner/Platform (High)
- **What:** Build sidebar/tiles/actions strictly from server capabilities. Hide all school-scoped CRUD (add/import staff/students/departments/classes/attendance) when !school_id.
- **Accept:** E2E as Owner/Platform shows no school CRUD UI; deep-links soft-redirect to role home without hitting network.

### Week 2 — Quality & Interop

#### 4. WCAG 2.2 AA Quick Wins (Medium)
- **What:** Add skip-link; ensure visible focus; fix dialog a11y; confirm touch targets; adjust contrast where needed.
- **Accept:** Axe checks pass on 10 key pages; manual keyboard walkthrough is smooth.

#### 5. Bulk Import Robustness (Medium)
- **What:** Add idempotency (natural keys), "created/updated/duplicate" preview, errors-only CSV, and clear per-row reasons.
- **Accept:** Re-import of same CSV yields 0 duplicates; only failed rows require re-upload.

#### 6. OneRoster Toggle (Medium)
- **What:** Import/export mapper for Users / Classes / Enrollments (+ Orgs/Terms if feasible). Keep native CSV mode.
- **Accept:** District OneRoster sample imports accurately; mapping doc included.

#### 7. CORS/CSP & PII Logs (Medium)
- **What:** Confirm prod CORS allowlists; tighten CSP; strip console in prod; route logs through redaction; ensure no PII in toasts.
- **Accept:** Security headers verified; prod console silent; logs masked.

### Backlog (nice-to-have)

- Retention/deletion workflow UI
- PWA-style offline queue for teacher marks
- Long-running export progress indicators

---

## 9) Acceptance Checklists (use as QA gates)

### Security & Abuse
- [ ] All unauthenticated webhooks enforce HMAC + timestamp; negative tests rejected.
- [ ] Server returns 429 + Retry-After under scripted load for login, invites, imports, messaging, payment initiation, webhooks.
- [ ] Prod CORS uses allowlist FQDNs; CSP is strict (no wildcards); headers verified.

### RBAC & Visibility
- [ ] Owner/Platform do not see school-scoped CRUD UI; deep-links soft-redirect with zero network calls.
- [ ] Admin/Principal (and Standalone Principal) see the full set needed to add/import staff/students and configure structure.

### Accessibility
- [ ] Skip-link works; focus is visible; dialogs are announced and trap focus; touch targets ≥44×44; basic contrast OK.
- [ ] Axe/Playwright checks pass on 10 key screens.

### Data Ops & Interop
- [ ] Imports are idempotent, show created/updated/duplicate counts, and provide an errors-only CSV.
- [ ] OneRoster mode successfully imports Users/Classes/Enrollments; mapping documented.

### Privacy/Logs
- [ ] No PII in toasts or logs; prod build strips console.*; redaction logger used.

---

## 10) Notes on Evidence & Secrets

**Evidence class** in this report reflects patterns confirmed in repo/config and expected runtime behavior. Engineering should confirm exact locations during implementation.

**Secrets:** You will add API keys later. The structure is ready; follow least-privilege, rotation, and per-function secret scoping when provisioning.

---

## Final Word

This plan is pragmatic: it secures what attackers target first, prevents abusive load, ensures the right people see the right UI, meets baseline WCAG, and makes bulk ops reliable for real schools (including African contexts with mixed levels and intermittent connectivity). Execute Week-1/Week-2 exactly as written with the acceptance checks above, and you'll be ready for a safe, credible pilot.
