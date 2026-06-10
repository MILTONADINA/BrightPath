# Docs reconciliation log — Phase 8 (docs-reconciler)

> Charter: `.claude/agents/docs-reconciler.md`. DOCS ONLY — no source files touched.
> Every status change below cites its evidence file/section. No score was raised.

## Run: 2026-06-10 (branch audit/fable5-final)

### Files patched
1. `docs/STACK_GAPS.md`
2. `docs/TECH_DEBT.md`
3. `CLAUDE.md`
4. `docs/audit/findings/docs-reconciliation.md` (this log)

### STACK_GAPS.md — status changes (31 register items, all from docs/audit/findings/observability-gaps.md)

| ID | Was (2026-04-03) | Now (MEASURED 2026-06-10) | Evidence |
|----|------------------|---------------------------|----------|
| SG-1 | DONE | PARTIALLY-DONE | observability-gaps.md §SG-1 (Resend + prod key live; DNS auth + inbox test remain) |
| SG-2 | DONE | PARTIALLY-DONE | §SG-2 (Invoice + User mutations un-logged) |
| SG-3 | DONE | CLOSED-since | §SG-3 (402 guard + dunning + cron verified) |
| SG-4 | DONE | **STILL-OPEN, escalated to CRITICAL** | §SG-4 + §OBS-1 (all backups are 20-byte empty gzips; code fix 6189ba5b per code-quality.md closure log; owner DATABASE_URL secret pending) |
| SG-5 | DONE | STILL-OPEN | §SG-5 + §OBS-3 (SENTRY_DSN not an Actions secret → release APKs ship with crash reporting OFF) |
| SG-6 | DONE | CLOSED-since | §SG-6 (real legal content, live 200s, DPA exists) |
| SG-7 | DONE | STILL-OPEN | §SG-7 (no support widget exists anywhere in the portal — prior claim false) |
| SG-8 | DONE | PARTIALLY-DONE | §SG-8 (instrumented; VITE_POSTHOG_KEY absent; ingested_event=false — zero events ever) |
| SG-9 | DONE | PARTIALLY-DONE | §SG-9 (health endpoints live; no evidence monitors/status page ever created) |
| SG-10 | DONE | CLOSED-since | §SG-10 |
| SG-11 | DONE | PARTIALLY-DONE | §SG-11 (3 tours shipped; admin report tour missing; parent-payment tour descoped to native) |
| SG-12 | DONE | PARTIALLY-DONE | §SG-12 (suite exists; k6/results/ empty; no M-Pesa scenario) |
| SG-13 | OPEN | PARTIALLY-DONE | §SG-13 (Meilisearch module shipped post-register; unprovisioned in prod) |
| SG-14 | OPEN | EXTERNAL-OWNER-STEP | §SG-14 (trigger unmet — no domain) |
| SG-15 | OPEN | EXTERNAL-OWNER-STEP | §SG-15 (trigger unmet) |
| SG-16 | DONE | CLOSED-since | §SG-16 + GROUND_TRUTH §4 (all listed files now 79-279 lines) |
| SG-17 | DONE ("0 remaining") | PARTIALLY-DONE (9 remain) | §SG-17 (rg → 9 across 6 files; "0 remaining" claim corrected) |
| SG-18 | DONE | STILL-OPEN | §SG-18 (hook defined, imported by no page) |
| SG-19 | DONE | PARTIALLY-DONE | §SG-19 (no lint rule/convention doc; pass unverifiable) |
| SG-20 | DEFERRED | STILL-OPEN (deferral valid) | §SG-20 |
| SG-21 | CLOSED | CLOSED-since | §SG-21 (re-verified) |
| SG-22 | CLOSED | CLOSED-since | §SG-22 (terms.service.ts L23-40) |
| SG-23 | CLOSED | CLOSED-since | §SG-23 (L42-57 + update-path re-validation) |
| SG-24 | CLOSED | CLOSED-since | §SG-24 (payments-write.service.ts L46-52) |
| SG-25 | DONE | PARTIALLY-DONE | §SG-25 (rules CRUD only; notifyFeeReminder has zero callers; no dispatch cron — reminders never send) |
| SD-1 | DEFERRED | EXTERNAL-OWNER-STEP | §SD-1 (unsigned builds only) |
| SD-2 | DEFERRED | EXTERNAL-OWNER-STEP | §SD-2 |
| SD-3 | DEFERRED (render.yaml trigger) | CLOSED-since (OBSOLETE) — entry rewritten to "serverless cache at scale" | §SD-3 (render.yaml deleted; no redis dep; cache.service.ts drop-in) |
| SD-4 | DEFERRED | EXTERNAL-OWNER-STEP (register was stale — creds now set) | §SD-4 (AFRICASTALKING_* in Vercel prod; live-vs-sandbox unconfirmed) |
| SD-5 | DEFERRED | EXTERNAL-OWNER-STEP | §SD-5 |
| SD-6 | CLOSED (said 7.6.0) | CLOSED-since (version corrected to 7.8.0) | §SD-6 + GROUND_TRUTH §1 |

Counts: CLOSED-since 10 · PARTIALLY-DONE 10 · STILL-OPEN 5 · EXTERNAL-OWNER-STEP 6 — matches
observability-gaps.md status-count table exactly.

New register entries added (priority + trigger):
- **SG-26** Flutter l10n adoption zero — MEDIUM, trigger: post-launch i18n sprint (flutter.md FLT-4)
- **SG-27** Payment-journey E2E missing — HIGH, trigger: before M-Pesa Go-Live (flutter.md journey map #6)
- **SG-28** Git-history secret purge via filter-repo — MEDIUM, trigger: owner go-ahead (destructive; keys already rotated — security.md §C6 confirms tree is clean)
- **SG-29** Envelope sweep: 63 success:false-with-200 + 16 query-POST-201 — LOW, trigger: next API-hygiene pass (backend-db.md BDB-12/BDB-13; cross-ref TECH_DEBT M6)

Other STACK_GAPS edits: header "Last updated" → 2026-06-10 with pointer to docs/audit/;
CRITICAL section now carries SG-4; measured-status legend added; summary table rebuilt with
measured statuses; AUDIT STATUS + NEXT ACTIONS rewritten around the measured walk (headline:
owner adds DATABASE_URL secret).

### TECH_DEBT.md — changes (per GROUND_TRUTH §4 + findings)

| Item | Was | Now | Evidence |
|------|-----|-----|----------|
| H1 npm vulns | "4 transitive path-to-regexp remain" | RESOLVED — path-to-regexp 8.4.2; 0 vulns workspace+backend | GROUND_TRUTH §1; code-quality.md CQ-1/CQ-2 (commit 0c69d469) |
| ARCH-1 | 32 direct fetch/axios | 36 (recount; mostly legitimate-by-category; ESLint guard owed) | code-quality.md CQ-3 |
| AUD-2 | open, "9 remaining" | **CLOSED** — 0 files >500 lines | GROUND_TRUTH §4; observability-gaps.md §SG-16 |
| AUD-3 | 101 inline styles | 9 | GROUND_TRUTH §4; §SG-17 |
| AUD-4 | 221 DOM accesses | 75 (remainder = lib-utility legitimate category) | GROUND_TRUTH §4; §SG-21 |
| AUD-5 | closed | re-verified: Navigator.push grep → 0 | GROUND_TRUTH §3 |
| M1/D6 Prisma | "7.6.0" | 7.8.0 | GROUND_TRUTH §1 |
| M6 envelope | open, vague | open with measured counts (63 + 16), cross-ref SG-29 | backend-db.md BDB-12/BDB-13 |
| M7 rate limiting | closed (messaging only) | note added: exports family now throttled | backend-db.md BDB-14; commit 72c6215e |
| D3 Redis | "render.yaml REDIS_ENABLED" | rewritten: serverless cache at scale (render.yaml gone) | observability-gaps.md §SD-3 |
| D4 AT SMS | "production credentials" | trigger updated: confirm non-sandbox + test SMS (creds set) | observability-gaps.md §SD-4 |
| Summary counts | Architecture 4 open / 5 closed; total 14/13 | 3 open / 6 closed; total 13/14 (AUD-2 closure) | derived from rows above |
| Health-score table | notes dated 2026-03-30 | numeric scores FROZEN (not re-derived — no measured scoring basis; no inflation); Notes refreshed with MEASURED 2026-06-10 evidence per row, incl. portal CAUTION: FE-1/FE-2 HIGH findings NOT yet verified closed | GROUND_TRUTH §1/§3/§4/§5; backend-db.md; security.md; flutter.md; frontend.md; code-quality.md closure log |
| Header | "Last updated 2026-03-30" | 2026-06-10 + docs/audit/ pointer | — |

### CLAUDE.md — changes
- Architecture diagram: backend URL `brightpath-1-8lx7.onrender.com` → `brightpath-backend-delta.vercel.app` (GROUND_TRUTH §1: Render removed).
- Session-resume note: "runs NestJS on Render" → "runs NestJS on Vercel (serverless — Render was removed)".
- New "Audit guards (2026-06-10)" subsection (11 lines) under Key Architecture Files: PreToolUse hooks (`.claude/hooks/`: god-files, invariants, dangerous-bash), semgrep rules dir (`.claude/semgrep/`), `docs/audit/VERIFICATION.md` as the canonical battery, and the `openapi-freshness` CI gate.
- "56 portal routes" did not appear in any of the three docs (no edit needed); ~360 figure already lives in GROUND_TRUTH.

### Not touched (per instructions)
RULES.md, BLUEPRINT files, README*, all source code, `docs/audit/GROUND_TRUTH.md`, the per-domain findings files (read-only inputs).
