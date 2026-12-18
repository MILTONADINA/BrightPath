REPAIR admission-remaining: 0 blockers fixed, 3 should-fix fixed, 1 left (finding 2: converting the 18 static sets needs the CTO to accept the debt list or order the conversions); decisions needed: Q1 purpose-multiplexed routes, Q2 the 18-entry debt list

DELIVER: feature/b80-cloud7-repair-admission-remaining-20261218 (BASE afd5323329). Head SHA: the commit that adds this file.

## Decisions needed
- Q1 (finding 1): one ADR-007 decision names one route. Some routes carry several purposes: relationships establish/transition/revoke/list, my learners, and identity invitations issue/accept/reissue (guardian re-check). Should a manifest that admits such a route admit every purpose it carries, or should the manifest name one purpose per route? Safe default for now: such a route declares no row and is refused in a restricted runtime. Only `GET /relationships/me/obligations` serves one row (BP-PAYER-LINK-001).
- Q2 (finding 2): should the 18 UNCONVERTED INV-AUTHZ-190 static sets be accepted as a shrink-only debt list, or converted (which sets, in what order)? Done here: a ratchet only. The ceiling is 18 and equals the list size, and every entry must be marked debt.

## What changed
- F1 should-fix: `identity-route-admission.helper.ts` adds `IDENTITY_ROUTE_ROWS` (catalogue op id -> its own rows) and `routeDeclaredRows`. In a restricted runtime, `requestNamedRequirements` now returns only the rows the request's own route declares, and only when the decision names that route. It no longer returns all 14. Dev/test behaviour is unchanged (staging list).
- F2 should-fix (ratchet only, conversion left for Q2): census spec adds `STATIC_SET_DEBT_CEILING = 18` and test 4 (size == ceiling, every entry starts `UNCONVERTED INV-AUTHZ-190 debt`). INV-AUTHZ-190 text now calls these debt, not reviewed exceptions.
- F3 should-fix: removed `as unknown as` (requests are now typed `Partial<RoleScopedRequest>`) and all 25 `// prettier-ignore` from both new specs. Both files were then run through prettier.
- F4 should-fix: every service case is bound to the compiled route of the handler that calls it (controller + handler name via `compiledRoutesOf`). This fixes confirmOperatorEvidence (the real route is `:id/operator-confirm`). `account.changeContact` has no route, and a test proves that (it is refused under every decision). New case `relationships.obligations`. A new test checks that a decision names exactly the declared rows for every identity route, and that every map key is a compiled route.
- F6 note (partly): `IdentityInvitationsService.reissue(..., request)` must now be passed explicitly (`AdmissionRequest | undefined`). Narrowing `AdmissionRequest` to `RouteAdmissionRequest` failed tsc: TS2559 says `RoleScopedRequest` has no properties in common with it (18 sites). Reverted, left as a note.
- Spec: INV-AUTHZ-190 Normative/Falsified-by extended (route-declared rows, shrink-only debt). No new clause ids, no gate changes.

## Commands (last line)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 48.2s` (exit 0)
- jest manifest-admission-census + remaining -> `Tests: 11 passed, 11 total` (exit 0)
- jest identity backup staff finance-adjustments finance-collection release-authority/{manifest-admission,runtime-operation-admission,staging-boot-policy,production-mode-admission-census} -> `Tests: 4599 passed, 4599 total` (exit 0)
- backend tsc `--max-old-space-size=12000` -> exit 0, no output. At 6656 the verdict saw OOM at BASE as well.
- `npx eslint <5 changed backend files>` -> exit 0 (synckit warning only)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0)
- `bash -n scripts/ci-local-gates.sh` -> exit 0 (gate script unchanged)

## Mutation proofs (restored with cp; restored run `Tests: 11 passed, 11 total`)
- M1 F1: `requestNamedRequirements` returns IDENTITY_REQUIREMENT_IDS when the route is named -> `Tests: 2 failed, 3 passed` (route-rows test + matrix C)
- M2 F4: rename `confirmEvidence` handler in the operator controller -> suite fails `no single compiled route for IdentityContactChangeOperatorController.confirmEvidence`
- M3 F2: ceiling 18 -> 19 -> `Tests: 1 failed, 5 passed`

## Left / notes
- F5 census reach (boolean `admitted:` flags, other set names, uncommitted T2 inventory): not changed. This needs a wider census design.
- F7-F10: notes, verified; no action.
- Collision: INV-AUTHZ-190 text is also edited by register-cells (spec ~19376); a textual merge conflict is likely there.

## Not run in cloud
Postgres integration specs, Docker canonical verification, full ci-local-gates, tsc at 6656 MB.

## LESSONS
- an `as unknown as` and prettier-ignore in a new spec | removed, typed via Partial<RoleScopedRequest> | worker wrote casts to silence a non-request fake (spec :100 on BASE) | the RULES ban needs a mechanical check over changed specs; not added (no reserved clause id), named for the CTO | n/a
- hand-typed route bindings drifted from the controllers (operator-confirm) | bindings read from compiled routes by handler | matrix spec typed paths instead of using compiledRoutesOf | `bindingOf` throws when no single compiled route matches | M2
- AdmissionRequest narrowing rejected by TS2559 for RoleScopedRequest | reverted | runtime-operation-admission.helper.ts:42 union with `object` hides it | open, listed for the CTO | tsc log
