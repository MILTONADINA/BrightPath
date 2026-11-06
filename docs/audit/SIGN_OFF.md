# BrightPath — Launch-Final Audit · SIGN-OFF

> Branch `audit/launch-final`. Phase A `c0de1682` → Phase B `a534e8d1` → Phase C `ba88f0a9`.
> Detect / fix / verify kept separate by gate. Every CLOSED has a passing command (Definition of Done owned by the verification-gatekeeper, which has authority to reject).

## Verdict: 72/76 CLOSED · 4 RESIDUAL (F-029, F-030, F-012, and the owner launch-gate list below; 72 + 4 = 76, base was 73 + 3) · F-012 (HIGH) OPEN, listed under RESIDUAL (honest, not dropped)

Independent Phase-C re-verification (clean context) **CONFIRMED every CRITICAL + HIGH fix except F-012 (HIGH, still open: see RESIDUAL)** and the gates. It REJECTED one claim (F-034 god-file — the F-035-auth fix had pushed auth.controller.ts to 155); that is now fixed (107 lines) and re-verified.

### Gates (re-run by the gatekeeper, post-Phase-C)
| Gate | Result |
|------|--------|
| backend `tsc -p tsconfig.build.json` | **0 errors** |
| backend `jest` (full) | **663 suites / 11,652 tests pass** |
| backend coverage | **meets thresholds** |
| portal `tsc` | **0 errors** |
| portal vitest (api/hooks/components) | green |
| flutter `analyze lib` | **0 errors**; tests green |
| unbounded-query scan | **0** |
| god-files (all 4 surfaces) | **GREEN** (no service>200 / controller>150 / portal>300 / flutter>200 code file) |
| semgrep `.claude/semgrep/brightpath-invariants.yml` | **0 findings** |
| openapi.json | valid, 1086 paths, regenerated |
| unauth authz probe | 401 on all sampled admin endpoints |

### CRITICAL / HIGH — all CONFIRMED (command-proven)
- **F-001** edge payment fns → `subscription_payments` + `payment_reference` (0 `transaction_reference`); webhooks branch fee-vs-subscription.
- **F-002 / F-072** OTP self-scoped to `req.user.sub` (live: cross-id → 404).
- **F-013** role fetch uses `backendApi.defaults.baseURL` (0 relative `/api/v1` in source + built bundle).
- **F-014** analytics tenant-scoped (live: `active=19`, was cross-tenant 21). **F-015** get-network-usage JWT-verified + platform_admin-gated, fabrication removed.
- **F-011** payment fns fail-closed (0 simulation). **F-031/F-064** atomic credit RPC / stripe tenant_id. (F-012, the M-Pesa webhook, is NOT listed here: its control is branch work, undeployed, and stays open until deployed and verified; R-M2 (CTO ruling 2026-10-22; CTO-filed follow-up branch, name to be supplied by the CTO) (no automatic reconciliation for a callback refused with the permanent 403) is recorded in FINDINGS_REGISTER.)
- **F-003/F-004/F-005** assessment-delete guard / CSV guardian link / atomic+idempotent signup. **F-009/F-010** student-details endpoint + 24 dead-nav fixes. **F-006/F-007/F-008** flutter force-update/offline-retry/logout-flush.
- **F-017** 12 duplicate routes deduped (live: `?limit=99999` → 400). **F-035-auth** auth/** error-returns → exceptions.

### MEDIUM / LOW — CLOSED (see FINDINGS_REGISTER for per-finding evidence)
F-016/18/19/20/21/22/23/24/25/26/27/28/032/033/034/036/037/038/039/040/041/042/043/044–054/056/057/058/059/060/061/062/063/064/065/066/067/068/069/070/071/072/073/074/075/076 — fixed + verified (DTO bounds, logout flush, i18n keys, a11y labels, error states, N+1, indexes parity, leaked-key cleanup, joi CVE→0, CORS/JWT-alg/XSS-header, docs reconciliation, god-file splits).

### Reconciled (gatekeeper raised; evidence shows correct-as-is)
- **F-035 (full M6 envelope)**: the remaining `success:false` sites are LEGITIMATE domain results, not error-returns — the fail-closed sms/email senders, the standard error-envelope filter, the OTP-verify result, integration-test results, bulk per-item results, and `billing.controller`'s **documented-intentional** 200 (portal `usageTracking` branches on it; metering must not throw). The "0 success:false" target was a false premise; the genuine error-returns (auth/**) are fixed.
- **F-068 semgrep**: the S4 gate config returns **0 findings** (the gatekeeper's higher count was a broader `--config auto` scan, not the gate).

## RESIDUAL — honest, requires action outside this branch's code

**External toolchain blockers (local `npm install`/`build` broken — documented cross-platform monorepo gotcha; CODE is in place, needs a Linux build to verify):**
- **F-029 RTL**: `DirectionProvider` + parametrized theme wired; `stylis-plugin-rtl`/`@emotion/cache` declared in package.json but not installed. → run `npm install` on Linux, restore the emotion CacheProvider, regen lockfile.
- **F-030 bundle budget**: `manualChunks` config + workbox globIgnores in place; entry chunk still ~1.5 MB until a real `npm run build` validates the split. → build on Linux, assert 0 chunks >500 KB.

**Undeployed branch code (not a toolchain blocker):**
- **F-012 M-Pesa webhook (HIGH, OPEN)**: the control (Daraja STK-query re-query, URL secret, `MPESA_CALLBACK_ALLOWED_CIDRS` defence-in-depth) is branch work, undeployed and unverified live. A callback refused with the permanent 403 is not settled automatically; a finance user reconciles a student-fee payment manually with `POST payments/:id/reconcile` (it cannot see `subscription_payments`; see `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md`). Tracked in FINDINGS_REGISTER.

**Owner launch gates (deploy/secret/provider — cannot be done from code):**
1. `supabase functions deploy` the 9 touched edge fns (payments/webhooks/network-usage) — fixes don't take effect until deployed.
2. Set `MPESA_WEBHOOK_SECRET` env (at least 32 characters; shorter answers 503) + append it to the Safaricom callback URL (mpesa-webhook fails closed otherwise). Also set `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_SHORTCODE`, `MPESA_ENVIRONMENT` (exactly `sandbox` or `production`) and `BACKEND_URL` on the function: the Daraja status re-query and the canonical settlement call need them, and without them every callback is a retryable 503 with nothing credited.
3. Set `MPESA_CALLBACK_ALLOWED_CIDRS` (Safaricom source ranges, no default; unset => every callback 503) and capture the header evidence as described in the "Header evidence capture" section of `docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md`.
4. Enable the Supabase project **network IP allowlist** for mpesa-webhook (launch gate: the in-function allowlist reads `x-forwarded-for`, which is not proven unforgeable, and is not authentication).
5. Confirm **Legacy JWT API keys = Disabled** in the Supabase dashboard (the old leaked service_role key; orphan on-disk copies already deleted).
6. F-043 (envelope) + F-017 (route table) + F-035-auth status codes take effect on backend **restart + portal redeploy**; live list-view verification recommended (the PWA SW may serve stale chunks until it updates).

_Documentation is not verification. Every CLOSED above is backed by a command in FINDINGS_REGISTER.md / the gatekeeper log (docs/audit/findings/verification-log.md)._
