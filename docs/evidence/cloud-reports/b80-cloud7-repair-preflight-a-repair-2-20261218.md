REPAIR preflight-a-repair-2: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: CTO — in-app angle brackets: (a) emit raw `<`/`>` in-app (narrows INV-VERIFY-182), or (b) portal + Flutter decode exactly `&lt;`/`&gt;` at render? Safe default kept: brackets stay entities in-app (reader sees `5 &lt; 7`), now pinned and stated as a designed exception, not claimed as a round-trip.

DELIVER: feature/b80-cloud7-repair-preflight-a-repair-2-20261218, BASE c7f3a8a27 (tip of feature/b80-cloud7-repair-preflight-a-repair-20261218; matches the verdict). Head SHA: the commit that adds this file.

## What changed
- Finding 1 (test modelled a client decode no client performs): `G3.6.rich-text-property.spec.ts` `showInApp` is now identity, matching the real
  renderers (portal `CommunicationCenter.tsx:223` `{message.content}`, Flutter `message_bubble.dart:78-79` `Text(message.content)`). The in-app
  and SMS round-trip suites run over the bracket-free corpus (a corpus guard keeps >=3 bracket-free and >=3 bracketed inputs). A new
  "designed exceptions" suite pins the exact string each reader sees on in_app/email/sms for 8 inputs from the verdict (`5 < 7`,
  `Mr. O'Neil -> 4B`, `Score >= 50 <- pass`, `If x<y and y>z`, `note: data: is due`, `AT&T; Johnson`, `C&A;D`, `Use &amp; for "and"`), plus
  a test that every bracketed ordinary text is NOT shown as typed in-app, so the open decision cannot be silently claimed closed.
- Finding 2 (INV-SEC-271 "ordinary text MUST round-trip" falsified at HEAD): the Normative now says ordinary text round-trips outside the
  designed exceptions, measured at the real client, and lists every exception (in-app bracket entities pending the CTO decision; SMS bracket
  removal; tag-like `<...>` spans; scheme word + colon; unknown named reference; typed reference decoded). Falsified-by and Enforced-by updated.
- `docs/evidence/preflight-v1-classification-20261217.md` G3.6 row: round-trip wording matches the above; the open question names both options.
- No product code changed; sanitizer behaviour, version 5 and every security assertion are unchanged. No clause id or gate added.

## Commands (repo root unless noted)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 1m 25.5s`, EXIT 0
- backend `npx jest <specs importing rich-content-*/conversation-message-sanitizer> src/common/security-content conversation-message-history messages-sanitized-send fr-025-stored-rich-content G3.3.catalogue-scope-census` -> EXIT 0, `Tests: 914 passed, 914 total` (39 suites; verdict ran 907, +7 new)
- backend `npx jest src/common/security-content/G3.6.rich-text-property.spec.ts` -> `Tests: 49 passed, 49 total`
- backend `npx eslint src/common/security-content/G3.6.rich-text-property.spec.ts` -> EXIT 0
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0
- suppression grep over added lines -> exit 1 (none). The two `-` expect lines in the diff are prettier re-indentation; both reappear as `+` lines.
- backend `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` -> EXIT 0, no output (the RULES.md 6656 MB heap aborted, exit 134, while an install ran beside it)

## Mutation proofs (spec/helper saved to scratch, restored with cp, cmp equal, final 49 passed)
- M1 (finding 1): restore the fake client decode in `showInApp` -> `Tests: 4 failed, 45 passed` (designed-exception in-app rows and the NOT-as-typed guard fail).
- M2 (the decision cannot land silently): in_app encoder = identity in `rich-content-allowlist.helper.ts` -> `-t 'designed exceptions'` `4 failed, 40 skipped, 5 passed`.

## Not run in the cloud
Docker canonical backend battery and coverage floor (no Docker); full `scripts/ci-local-gates.sh`; live portal/Flutter rendering (finding 1
rests on render-site source, as in the verdict).

## Notes carried (unchanged, from the verdict)
F3 portal `email/helpers.ts` `stripHtml` outside the census; F4-F7; verdict note 3 (stored in_app keeps raw `&"'`: any future HTML consumer
must use the email encoder); verdict note 4: this branch conflicts with feature/b80-cloud7-repair-release-receipts-repair-20261218 in
PLATFORM_INVARIANTS_SPEC.md and the G1.5 floor (16 here vs 7 there) — resolve at merge, not here.

## LESSONS
- test reader model diverged from the real client | showInApp = identity + pinned exceptions | the earlier repair wrote a reader model from the clause instead of from the render sites (spec:591 at BASE) | corpus guard + NOT-as-typed guard fail if brackets are either hidden by a fake decode or silently changed | M1, M2
- clause stated a MUST the suite filtered out | exceptions enumerated in the clause, each pinned | an `it.each(...filter(...))` silently narrowed a MUST (spec:613 at BASE) | the corpus-size guard fails if a filter empties either half | M1
- backend tsc OOM (exit 134) at the RULES.md heap | re-ran at 12000 MB, exit 0 | RULES.md "Installing" line pins 6656 MB, too small with a concurrent process | not fixed here (briefs branch is not mine to push); CTO: raise it or forbid concurrent jobs | n/a
