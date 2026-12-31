# Marketing pricing candidate — 2026-12-22

OUT-OF-LANE: apps/marketing/package.json — integration owner must register src/app/pricing/pricing.test.tsx in test:contracts. apps/marketing/src/lib/profile-claims-artifact.ts — the existing rule has no price/trial launch condition; only the launch owner may extend its approved evidence vocabulary. No out-of-lane file was edited.

## Scope and disposition

Practice build only, on feature/marketing-price-page-20261222, based on 6260fbb9ddc872518091235970770d3698b9e831. No release, deployment, signup, payment, mail, migration, catalogue or generated-client change.

Specification integrity: BLUEPRINT.md:732-734 and :908-911 treat commercial terms as separately governed. This job's 2026-12-22 orders supply the candidate version-1 values and explicitly keep release admission off. The predecessor trace's G11 (exact quote) and G27 (admission/convergence), plus O02/O04, distinguish marketing display from billing authority. This page is not a quote, checkout or school activation.

Existing constraints: INV-TRUTH-028 at docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:962-1038; features/feature-08-cohort-profiles.md:17-24, :68-69, :93. Existing implementation patterns: apps/marketing/src/app/pricing/page.tsx:4-7 (neutral metadata), :15-40 (early-access fallback); apps/marketing/src/lib/public-claims.test.ts:26-32 (SSR text extraction); apps/marketing/src/lib/profile-claims-artifact.ts:14-17, :46-50 (only country/provider evidence dimensions).

This implements an existing invariant, not a new or changed invariant. No invariant spec, ratchet, signed document or authority file is changed.

## Delivery by requested point

1. Data and offer: apps/marketing/src/data/price-list-v1.json holds all commercial values in one candidate data file. Three regional cards derive currency, amount, minimum and period from it. Shared terms derive active-student/prepaid basis, all modules, no setup fee, SMS at cost, 30-day trial, no payment details and unspecified tax rate. The independent deep-equality test uses the job's version-1 orders, not values computed by the renderer. Rates, minimums and duration are not constants in component code.

   Important boundary: no canonical backend price-list file exists in this branch's discovered price-list paths. This is a marketing mirror of the job's version-1 orders, not proof of parity with another builder's eventual backend artifact. Integration must compare the complete JSON with that artifact before launch. SMS trial allowance remains null (unspecified); no numeric cap or tax rate is invented. The marketing display is not a country-to-region billing resolver.

2. Public claims: the actual page calls the unchanged findUnsupportedClaims through publicPricingContent, over the entire offer copy. Any unsupported claim, or a thrown checker error, withholds every card and term; the existing early-access page and neutral metadata remain. Price amounts are absent from the denied page markup, not hidden with CSS and not serialized to browser props. No environment/query/browser launch flag was added.

   The current public-claims implementation cannot evidence a price or trial at all: profile-claims-artifact.ts only maps country and provider. A country EVIDENCED cell, or even invented price/trial cells, cannot open this page. There is no real allowed launch state to exercise without the forbidden authority-file change. The positive SSR test uses the explicitly fake PublicClaimsCheck port to exercise the complete future display; it is NOT a passing launch-rule state or release permission. Both the real denied state and the isolated accepted-port state are proved, but an actual future launch-rule allowed state remains unbuilt pending the launch owner's approved rule.

3. Rendering: the Next.js route stays a synchronous server component using MUI v7. The offer uses responsive Grid cards, one h1, h2 regional headings, labelled sections and a semantic terms list. No client directive, browser business transport or runtime backend call is added. Static data requires no loading spinner or async empty state. Malformed JSON fails compilation; missing/changed required data fails the contract test. Checker unavailability returns the existing honest fallback. Browser/device accessibility certification and a complete Next production build were not run in this bounded lane; SSR markup and scoped TypeScript were exercised.

## Files

- apps/marketing/src/app/pricing/page.tsx — prefer an admitted offer; otherwise retain existing early-access content.
- apps/marketing/src/app/pricing/pricing.test.tsx — six focused data, SSR, refusal, metadata, authority and server-boundary cases.
- apps/marketing/src/components/pricing/PricingOffer.tsx — gated server-rendered MUI offer.
- apps/marketing/src/components/pricing/pricing-content.ts — data-derived copy and fail-closed claims port.
- apps/marketing/src/data/price-list-v1.json — candidate marketing mirror.
- docs/evidence/marketing-price-page-20261222.md — this handoff.

## Executed verification

Prerequisite: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && CI=true timeout 300 nice -n 10 pnpm install --frozen-lockfile --prefer-offline`

Output: `Lockfile is up to date, resolution step is skipped`; last line `Done in 1m 45.9s`. No new package was added.

Focused restored run: `pnpm --filter marketing exec tsx --test src/app/pricing/pricing.test.tsx`

Output: `ℹ tests 6`, `ℹ pass 6`, `ℹ fail 0`, `ℹ skipped 0`; last line `ℹ duration_ms 1795.405958`.

Existing claims regressions: `pnpm --filter marketing exec tsx --test src/lib/public-claims.test.ts src/lib/US-08.1.profile-claims-artifact.test.ts`

Output: `ℹ tests 30`, `ℹ pass 30`, `ℹ fail 0`, `ℹ skipped 0`; last line `ℹ duration_ms 2450.547375`.

Changed-file lint: `pnpm --filter marketing exec eslint src/app/pricing/page.tsx src/app/pricing/pricing.test.tsx src/components/pricing/PricingOffer.tsx src/components/pricing/pricing-content.ts --max-warnings=0 && printf 'PASS: pricing changed-file ESLint\n'`

Last line: `PASS: pricing changed-file ESLint`.

Scoped type check (not whole-project): `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter marketing exec tsc --noEmit --incremental false --target ES2017 --lib dom,dom.iterable,esnext --strict --esModuleInterop --module esnext --moduleResolution bundler --resolveJsonModule --jsx react-jsx --skipLibCheck src/app/pricing/page.tsx src/app/pricing/pricing.test.tsx src/components/pricing/PricingOffer.tsx src/components/pricing/pricing-content.ts && printf 'PASS: scoped pricing TypeScript check\n'`

Last line: `PASS: scoped pricing TypeScript check`.

Required mount check: `node scripts/check-backend-jest-mount-scope.mjs`

Last line: `PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)`.

Required script registration check: `node --test scripts/script-tests-registered.test.mjs`

Output: `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`; last line `ℹ duration_ms 244.798166`. This checks scripts tests, not registration of the new marketing test; that registration is the out-of-lane follow-up above.

## Break-and-restore proofs

Expected failing full run: `pnpm --filter marketing exec tsx --test src/app/pricing/pricing.test.tsx` with three temporary mutations: Kenya perStudent 100 -> 101, claim refusal inverted from length === 0 to length >= 0, and minimum rendering replaced with the region label.

- Data mutation: output included `+       perStudent: '101',` and `-       perStudent: '100',` in the independent equality failure.
- Rule mutation: `✖ withholds the entire offer if any one claim is refused or the rule fails (3.170875ms)`. The real-default-page and invented-profile-evidence tests also failed. Full run output: `ℹ fail 5` (expected).
- Because data drift initially masked the minimum-rendering failure, data and rule were restored first, then the rendering mutation alone was exercised with `pnpm --filter marketing exec tsx --test --test-name-pattern='renders the entire' src/app/pricing/pricing.test.tsx`. Output: `AssertionError [ERR_ASSERTION]: missing rendered offer: Minimum KES 7,500 per term`; `ℹ fail 1` (expected).
- Restored minimum rendering, then ran the complete focused test file: `ℹ pass 6`, `ℹ fail 0`, with no skipped tests, as recorded above. No mutation or assertion deletion remains in the submitted tree.

## Ports and integration handoff

- ports: PublicClaimsCheck(copy: string) -> readonly ClaimMatch[], in components/pricing/pricing-content.ts. The default binding is the real unchanged findUnsupportedClaims. The accepting binding exists only in tests. Integration must not connect it to request fields, browser controls or an unreviewed feature flag.
- Data handoff: price-list-v1.json is the reviewable marketing projection; the billing owner must provide the canonical version-1 source for parity verification. No cross-client business API was invented.
- catalogue_entries_needed: [] for this static marketing change. The owner still needs approved price/trial/country/module claims in the governing commercial and release artifacts, plus launch-rule support. No new operation id is proposed here.
- module_registration_needed: [] (no backend module).
- migrations: [] (no database change).
- not_built: actual price/trial launch-rule acceptance; canonical backend-list drift comparison; routine CI registration of the focused test. Each requires another lane, not a signature to finish this practice renderer.
- follow_ups: register the test in marketing test:contracts; compare the candidate JSON to billing's version-1 artifact; review complete public copy and approved claims at launch; exercise the real accepted-rule state and Next/browser accessibility before deployment.

## LESSONS

- Missing guessed feature filename | discovered and read features/feature-08-cohort-profiles.md | repository reference lookup, not product defect | discover filenames before reading | search returned the real filename; its FR-007 was used above.
- Profile review does not imply price permission | fail closed and retain early access | profile-claims-artifact.ts:14-17 and :46-50 deliberately omit price/trial dimensions | test invented EVIDENCED price/trial cells alongside country evidence | restored focused run passes the explicit no-launch-permission case; inverted refusal fails it.
- Combined rendering mutation masked by earlier data failure | restored data/checker before isolated minimum proof | mutation-probe ordering, not product defect | isolate the next mutation after upstream inputs are restored | isolated run reported the exact missing minimum before full restored pass.

## Completion boundary

verdict: PARTIAL for the complete requested real-launch-state proof; the in-lane practice renderer and denial behavior are implemented and locally verified. This evidence does not establish code convergence, release admission, a live public price, canonical billing parity or production readiness. Recovery is the unchanged fail-closed fallback; no effects or tenant data are involved.
