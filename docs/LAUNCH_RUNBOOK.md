# BrightPath — Launch Runbook

> **HISTORICAL — DO NOT EXECUTE.** This 2026-05-28 runbook targets the retired
> Render deployment. The canonical backend is Vercel serverless under
> [`ADR-002`](architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md). Use
> [`RELEASE_PROCESS.md`](ops/RELEASE_PROCESS.md) and
> [`DEPLOYMENT_GUIDE.md`](deployment/DEPLOYMENT_GUIDE.md) for current release
> and recovery work.

> **Audience:** the operator (Milton or anyone with Render/Vercel/Supabase/GitHub access) executing the unblock sequence the moment Q-1 (Render billing) and/or Q-2 (GitHub Actions billing) lift. Every step has an exact command and a verification check. Do not skip verifications.

> **Last revised:** 2026-05-28
> **Companion docs:** [`CTO_QUALITY_STATE.md`](CTO_QUALITY_STATE.md) · [`LAUNCH_STATUS.md`](LAUNCH_STATUS.md) · [`Q10_INVENTORY.md`](Q10_INVENTORY.md) · [`L10N_COVERAGE.md`](L10N_COVERAGE.md)

---

## 0 · Pre-flight (15 min)

Run these from `/Users/milton/Projects/BrightPath` on `main` HEAD. Every check should be ✓ before you touch a paid service.

```bash
# Working tree should be clean (only generated artefacts + this runbook noise).
git status --short

# Tip of main should still be the May-5 quality push or a descendant.
git log --oneline -5

# Verify the migration draft is staged-ready and unique.
ls supabase/migrations/20260528000001_drop_legacy_school_id.sql

# Verify the new automations are in place (hooks, agents, skills).
ls .claude/hooks/ .claude/agents/ .claude/skills/

# Owner-run only: reaches the hosted project, requires authenticated linked CLI.
# There is NO dry-run mode. Agents must never execute this step.
BP_ALLOW_HOSTED_ADVISOR=owner node scripts/check-supabase-advisor.mjs
```

If any check fails, stop and investigate before paying any bill — the bill won't fix a divergent main.

---

## 1 · Unblock Q-1 (Render — backend SUSPENDED)

### 1.1 Pay Render bill

Web dashboard: <https://dashboard.render.com/billing>. Top up or settle the suspension on `brightpath-api` (service ID lives in `render.yaml`).

### 1.2 Audit env vars before redeploying

Render dashboard → `brightpath-api` → Environment. Confirm all of:

| Var | Why it's required | Source if missing |
|---|---|---|
| `DATABASE_URL` | Supabase pooler URL for Prisma | Supabase dashboard → Database → Connection string (Pooler) |
| `SUPABASE_URL` | Server-side Supabase client | Supabase project settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Privileged server ops (RLS bypass) | Supabase project settings — **rotate if ≥6 months old** |
| `SUPABASE_JWT_SECRET` | Optional legacy HS256 verification (ES256/RS256 use JWKS); if unset, set `EVENT_FEED_CURSOR_SECRET` | Supabase project settings |
| `ENCRYPTION_KEY` | At-rest encryption of payment credentials | rotated 2026-03-25; in `1Password` |
| `RESEND_API_KEY` | Email delivery | Resend dashboard |
| `SENTRY_DSN` | Server error reporting | Sentry project `4510372980981760` |
| `FRONTEND_URL` | CORS allowlist | `https://bright-path-ten.vercel.app` for now |
| `MPESA_*`, `MTN_*`, `AIRTEL_*`, `STRIPE_*` | Payment providers | provider dashboards; **still sandbox for prod-readiness audit** |

### 1.3 Resume + deploy

```bash
# Trigger Render to redeploy from current main (862c53da).
curl -fsSL "$RENDER_DEPLOY_HOOK_URL"
```

Watch the deploy in the Render dashboard. The build should:
1. `pnpm install --frozen-lockfile` succeeds
2. `nest build` succeeds
3. `prisma generate` succeeds
4. Health endpoint `/health` returns 200 within 60s of boot

### 1.4 Verify

```bash
# From a machine that can reach the public URL:
curl -fsS https://brightpath-backend-delta.vercel.app/health
# expected: {"status":"ok","db":"ok","cache":"ok"}  (exact shape per HealthController)

bash scripts/verify-deployment.sh https://brightpath-backend-delta.vercel.app
# expected: 0 failures
```

If `/health` returns 5xx, check the Vercel function logs — typically a missing env var or a Prisma engine binary mismatch with the serverless runtime. Roll back to the previous green deploy via the Vercel dashboard (Deployments → previous → "Promote to Production").

---

## 2 · Q-3 step 7 — drop legacy `school_id` columns

**Do not run this until Render has been up + serving traffic for ≥48 hours** on the dual-write code. The pre-flight in the migration enforces backfill completeness, but only soak time confirms no client path is still writing/reading the legacy column.

### 2.1 Confirm dual-write is live in production logs

```bash
# In the Render dashboard, tail logs for ~5 minutes during traffic and grep for
# any write path that mentions school_id. Should be zero.
# (Dual-write writes both columns simultaneously, so seeing both is expected;
#  what we want is zero writes that touch ONLY school_id.)
```

### 2.2 Apply the migration

```bash
cd supabase
supabase migration list --linked
# verify 20260528000001_drop_legacy_school_id has NOT been applied yet

supabase db push --linked
# the migration's BEGIN; ... COMMIT; runs the pre-flight asserts before any DDL.
# if pre-flight fails, NO columns are dropped (transaction rolls back).
```

### 2.3 Patch Prisma schema in the same backend release

Edit `backend/prisma/schema.prisma`:

```diff
 model profiles {
   id                            String                          @id @db.Uuid
   tenant_id                     String?                         @db.Uuid
-  school_id                     String?                         @db.Uuid
-  // organization_id is the canonical column going forward — same FK as
-  // school_id (organizations.id). Added as part of the expand-contract
-  // for school_id → organization_id (see migration 20260504170000).
-  // school_id stays in place for the API-compat transition window.
   organization_id               String?                         @db.Uuid
   ...
-  organizations                 organizations?                  @relation(fields: [school_id], references: [id], onDelete: SetNull, onUpdate: NoAction)
+  organizations                 organizations?                  @relation(fields: [organization_id], references: [id], onDelete: SetNull, onUpdate: NoAction)
   ...
-  @@index([school_id], map: "idx_profiles_school")
   @@index([organization_id], map: "idx_profiles_organization")
 }

 model user_invitations_v2 {
   ...
-  school_id        String?        @db.Uuid
-  // Expand-contract column added 20260504170000 — same FK as school_id.
   organization_id  String?        @db.Uuid
   ...
-  organizations    organizations? @relation(fields: [school_id], references: [id], onDelete: Cascade, onUpdate: NoAction)
+  organizations    organizations? @relation(fields: [organization_id], references: [id], onDelete: Cascade, onUpdate: NoAction)
   ...
-  @@index([school_id], map: "idx_user_invitations_v2_school_id_fk")
   @@index([organization_id], map: "idx_user_invitations_v2_organization_id_fk")
 }

 model departments {
   ...
-  school_id              String?                  @db.Uuid
-  // Expand-contract column added 20260504170000 — FK to organizations.id
-  // (departments.school_id never had a Prisma relation declared but
-  // the live SQL column logically points at organizations).
   organization_id        String?                  @db.Uuid
   ...
 }
```

Then:

```bash
cd backend
npx prisma generate
npx prisma format
npm run build
npm run lint:ci
npm run test:cov
```

All four must pass before pushing. If `test:cov` regresses, the most likely cause is a spec that still references `school_id` directly — fix the spec, don't add a fallback.

### 2.4 Deploy + verify

```bash
# Commit the Prisma diff, push, let Render auto-deploy.
git add backend/prisma/schema.prisma
git commit -m "refactor(schema): drop legacy school_id from profiles/invitations/departments (Q-3 step 7)"
git push origin main

# After Vercel reports green deploy:
curl -fsS https://brightpath-backend-delta.vercel.app/health
curl -fsS https://brightpath-backend-delta.vercel.app/owner/dashboard/schools \
  -H "Authorization: Bearer $TEST_JWT"
# expected: 200 with school list (was the workaround site that originally caught the rename bug)
```

### 2.5 Rollback (if step 7 needs to be reverted)

The migration drops columns — there is no in-place rollback. If a regression appears:

1. Re-add the columns: `ALTER TABLE public.profiles ADD COLUMN school_id uuid;` (and the same for the other two tables) + re-add FK + index.
2. Backfill from `organization_id`: `UPDATE public.profiles SET school_id = organization_id;`
3. Revert the Prisma schema commit on main.
4. Redeploy backend.

Document the regression in `docs/CTO_QUALITY_STATE.md §3` before doing any of this.

---

## 3 · Unblock Q-2 (GitHub Actions — CI billing)

### 3.1 Pay GitHub bill

<https://github.com/settings/billing> — top up Actions minutes or upgrade plan. Confirm with `gh api users/MILTONADINA/settings/billing/actions` if `gh` is authenticated with `user` scope (`gh auth refresh -h github.com -s user`).

### 3.2 Re-trigger CI on main

```bash
# Empty trigger commit so we can observe the first post-billing CI run cleanly.
git commit --allow-empty -m "chore: retrigger CI after billing restore"
git push origin main

# Watch:
gh run list --branch main --limit 5
gh run watch  # if a run is in progress
```

### 3.3 Validate every workflow runs (not startup_failure)

Expected workflow set (24 files in `.github/workflows/`). All must produce real jobs:

```bash
gh run list --branch main --limit 30
# Look for `conclusion: success` per workflow. startup_failure means the
# quota issue persists — go back to step 3.1.
```

### 3.4 Verify Q-10 gate output (it WILL fail until splits land)

```bash
gh run view <code-quality-gates-run-id> --log | grep -E "(over 200|over 150|over 300)" | head
# Expected: 87 entries (46 backend services + 39 controllers + 2 Flutter).
# This is the planned-baseline state. Splits proceed per Q-10 plan.
```

If unbounded-queries also fails (it shouldn't — we held at 0), investigate before merging anything else.

---

## 4 · Q-10 god-files reduction

Track each split per file in `docs/Q10_INVENTORY.md` (strike through the row + record sibling LOC). Reference commits land per file:

```
refactor(<module>): split <ParentService> via <SiblingService> (Q-10) — <LOC_before> → <LOC_parent>+<LOC_sibling>
```

Use the splitter agent (preferred for isolation) or the `/split-god-file <path>` skill (preferred for single-file inline work). See [`.claude/agents/god-file-splitter.md`](../.claude/agents/god-file-splitter.md) for the established pattern and reference implementations.

Priority sequence per `docs/Q10_INVENTORY.md §Splitting order`:

1. **Top-5 backend services** (notification-delivery 409, students-core 382, enrollments-mutations 345, exams-reports 327, tvet-industry 322).
2. **Next 5 backend services** (financial-mpesa 303, enrollments-query 288, university-departments 283, grades-crud 283, grades-reports 266).
3. **Top-10 backend controllers** in parallel.
4. **2 Flutter files**.
5. Remaining 31 services + 29 controllers via batches of 5.

After each batch, confirm `bash scripts/q10-inventory.sh` shows the expected decrease and CI passes.

---

## 5 · Flutter release rebuild

Flutter local env requires `FLUTTER_SUPPRESS_ANALYTICS=true` per Q-7.

### 5.1 Android release AAB (for Play internal track)

```bash
cd /Users/milton/Projects/BrightPath/apps/flutter
flutter build appbundle --release --dart-define-from-file=flutter-build.env
# output: build/app/outputs/bundle/release/app-release.aab
```

Upload to Google Play Console → BrightPath app → Internal testing → Create new release → upload `app-release.aab`. Invite 5 test users.

### 5.2 Real device validation (per `LAUNCH_STATUS.md §9`)

- Install on Samsung Galaxy A03 (2 GB RAM, Android 11, real 3G network).
- Walk all 4 user journeys: admin, teacher, parent, student.
- Push notification E2E.
- Verify offline-first works on airplane mode: mark attendance → re-enable → sync.

---

## 6 · L10n quick wins (per `L10N_COVERAGE.md`)

These don't need Render or CI quota.

### 6.1 Portal — 28 missing M-Pesa keys

```bash
# Source the english keys to a temp file for translators.
node -e "
const fs=require('fs');
const en=JSON.parse(fs.readFileSync('apps/portal/src/i18n/languages/en/payments.json','utf8'));
const fr=JSON.parse(fs.readFileSync('apps/portal/src/i18n/languages/fr/payments.json','utf8'));
function flatten(o,p='') { const r={}; for(const k in o){const v=o[k]; const x=p?p+'.'+k:k; if(typeof v==='object'&&v!==null)Object.assign(r,flatten(v,x)); else r[x]=v;} return r; }
const enF=flatten(en), frF=flatten(fr);
const missing=Object.keys(enF).filter(k=>!(k in frF));
for (const k of missing) console.log(k + '\t' + JSON.stringify(enF[k]));
" > /tmp/payments-missing.tsv

# Translate via DeepL (fr/ar) + professional translators (sw/ha/yo/am).
# Patch each apps/portal/src/i18n/languages/<lang>/payments.json with the
# 28 new keys preserving the original nested shape.
```

### 6.2 Flutter — scaffold ha/yo/am

```bash
cp apps/flutter/lib/l10n/app_en.arb apps/flutter/lib/l10n/app_ha.arb
cp apps/flutter/lib/l10n/app_en.arb apps/flutter/lib/l10n/app_yo.arb
cp apps/flutter/lib/l10n/app_en.arb apps/flutter/lib/l10n/app_am.arb
# Edit @@locale field in each; translate values.
# Register in lib/main.dart supportedLocales + Locale('ha'), Locale('yo'), Locale('am').

cd apps/flutter
FLUTTER_SUPPRESS_ANALYTICS=true flutter gen-l10n
flutter analyze   # must be 0 issues
flutter test      # must stay green
```

### 6.3 Marketing — wire next-intl

Strategic call. If the first pilot is anglophone (Kenya), defer. If Senegal/CIV/Morocco, do this first (~1-2 days work):

```bash
cd apps/marketing
pnpm add next-intl
# Create src/i18n/, mirror portal's 5-namespace layout.
# Add middleware.ts to redirect / → /[locale] based on Accept-Language.
# Emit hreflang alternates from app/[locale]/layout.tsx via the metadata API.
```

---

## 7 · Pen-test + security scans against live staging

After §1 confirms backend is up:

```bash
gh workflow run nuclei-scan.yml -f target=https://brightpath-backend-delta.vercel.app
gh workflow run zap-scan.yml -f target=https://brightpath-backend-delta.vercel.app
gh workflow run security-scan.yml
```

Triage findings:
- Critical → fix on a `feature/*` branch and promote it through `dev` → `main`
  before any further deploys.
- High → file as Q-items in `CTO_QUALITY_STATE.md §3`.
- Medium/Low → log; address in the next planned hardening pass.

Enable Supabase HIBP password protection:

> Supabase dashboard → Auth → Providers → Email → "Check HIBP for leaked passwords" → toggle on. This closes the last advisor WARN that needs a dashboard action (no migration possible).

---

## 8 · Pilot tenant onboarding

The first real tenant validates everything 1-7 only certified.

1. Identify a school (the demo tenant `5a2275bd-…` is for QA, not a real customer).
2. Run them through the onboarding wizard end-to-end.
3. Verify M-Pesa STK push works against the live shortcode (not sandbox).
4. Verify push notifications arrive on at least 3 real devices (one each: high-end Android, low-end Android Galaxy A03, iOS).
5. Have the school admin walk the 4 user journeys themselves; record any UX friction.

---

## 9 · Custom domain (parallel track)

Independent of 1-8. Cf. `docs/deployment/DOMAIN_SETUP.md`:

1. Purchase domain (Namecheap/Cloudflare).
2. DNS:
   - `@` and `www` → Vercel (marketing)
   - `app.<domain>` → Vercel (portal)
   - `api.<domain>` → Vercel (backend)
3. Update `FRONTEND_URL` on the Vercel backend to the new portal URL.
4. Export deployment-day `BACKEND_ORIGIN` in the portal deployment shell,
   regenerate routing and deploy with `--local-config` per
   `docs/deployment/DEPLOYMENT_GUIDE.md` section 5.2. Browser calls stay relative
   `/api/v1`. Run section 5.4; stop promotion if the same-origin JSON check fails.
   Marketing has a separate `NEXT_PUBLIC_API_URL` setting (section 6.2).
5. Keep Flutter on platform TLS, set an HTTPS `API_BASE_URL`, verify the public
   chain/hostname/expiry on supported real devices, and run
   `node scripts/check-flutter-transport-trust.mjs`. Do not add pins without an
   accepted mobile transport-trust ADR and recovery evidence.
6. Update M-Pesa callback URL with Safaricom developer portal.
7. Update Stripe webhook endpoint to the new API host.

---

## 10 · iOS launch (parallel track, longest lead time)

Independent of 1-9. Cf. `docs/LAUNCH_STATUS.md §10`:

1. Confirm/complete Apple Developer Program enrollment ($99/yr) — account `miltonadina@gmail.com`.
2. Register bundle ID `school.brightpath.brightpath` in App Store Connect.
3. Distribution cert + provisioning profile via Xcode / `fastlane`.
4. Drop `GoogleService-Info.plist` (download from Firebase project `brghtpath-e1f46`) into `apps/flutter/ios/Runner/`.
5. APNs auth key uploaded to Firebase.
6. `cd apps/flutter && flutter build ios --release` (on macOS; Windows can't sign iOS builds).
7. Archive in Xcode → upload to App Store Connect → TestFlight internal testers → submit for App Review.

---

## Done-state

The platform is "actually launched" when:

- [ ] §1 ✓ Render up, health green, traffic flowing
- [ ] §2 ✓ Q-3 step 7 applied, both portal + Flutter still functional
- [ ] §3 ✓ CI green on main on a non-trivial commit
- [ ] §4 ✓ Q-10 god-files at 0 (or accepted exceptions listed in CTO doc)
- [ ] §5 ✓ Android internal-track build live, 5 users invited, validated on Galaxy A03
- [ ] §7 ✓ Nuclei + ZAP green, HIBP enabled
- [ ] §8 ✓ First real tenant onboarded and using daily
- [ ] §9 ✓ Custom domain serving all surfaces
- [ ] §10 ✓ TestFlight build available
- [ ] L10n ✓ Pilot-language coverage at 100% (per L10N_COVERAGE.md target for the pilot region)

When all are checked, update `docs/LAUNCH_STATUS.md §TL;DR` and `docs/CTO_QUALITY_STATE.md` accordingly.
