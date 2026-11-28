# Backend lint gate [15a], split3-c: communication, integrations, messages, onboarding

Caps: a service is at most 200 lines, a controller at most 150 (specs exempt).
Each of the 11 files failed `prettier --check`, and formatting alone pushed every
one of them over its cap. Each is now formatted and under its cap. Nothing was
rewritten: code moved unchanged into new sibling files, with only the receiver
changed (`this.x` became an explicit parameter or `deps.x`).

"Before" is the file on the branch tip before this job (`43129a58fa`). "Formatted"
is that file after `npx prettier` with nothing else changed. "Final" is the
committed file.

| File | Before | Formatted | Final | Step | New files |
|---|---|---|---|---|---|
| communication/announcement-versions/announcement-versions.controller.ts | 143 | 155 | 142 | 2 (`actorOf` moved) | `announcement-versions-actor.helper.ts` |
| communication/emergency/comm-emergency.controller.ts | 147 | 168 | 147 | 1 (`EmergencyStep` composed decorator and 3 class-level response options moved) | `comm-emergency.controller.swagger.ts` |
| communication/sms/sms-sender.service.ts | 186 | 202 | 99 | 2 (`dispatch` body and `logSms` moved) | `sms-sender-dispatch.helper.ts` |
| integrations/integrations-webhooks-keys.service.ts | 178 | 237 | 153 | 2 (`verify` body moved) | `integrations-webhooks-verify.helper.ts` |
| integrations/integrations-webhooks.controller.ts | 113 | 190 | 137 | 1 + 2 (11 Swagger option objects, 6 handler bodies) | `integrations-webhooks.controller.swagger.ts`, `integrations-webhooks.controller.routes.ts` |
| integrations/integrations-webhooks.service.ts | 172 | 201 | 190 | 2 (`assertSchool` moved) | `integrations-webhooks-school.helper.ts` |
| integrations/lms-video-webhook.service.ts | 191 | 258 | 180 | 2 (`apply`, `correlateAndRecord` moved) | `lms-video-webhook-apply.helper.ts` |
| messages/conversation-send-policy.service.ts | 199 | 202 | 172 | 2 (`matrixVerdict` moved) | `conversation-send-matrix.helper.ts` |
| messages/conversations-crud.controller.ts | 150 | 152 | 143 | 1 + 2 (retract summary, `listMessages` body) | `conversations-crud.controller.swagger.ts`, `conversations-crud.controller.routes.ts` |
| messages/message-versions/message-versions.service.ts | 183 | 204 | 174 | 2 (`attachmentCount`, `toMessageVersionDto` moved and re-exported, so the importer is unchanged) | `message-version-dto.helper.ts` |
| onboarding/invitation-reissue.service.ts | 198 | 204 | 189 | 2 (`response` projection moved) | `invitation-reissue-response.helper.ts` |

No class was split. No route, HTTP method, guard, capability decorator, DTO or
operationId changed.

What was kept in place on purpose:

- `integrations-webhooks.service.ts` still holds `webhook_subscriptions.update`
  (`where:id`), which `scripts/tenancy-invariants-baseline.json` pins to that path.
  Only the school-existence check moved.
- `conversation-send-policy.service.ts` still holds the pinned
  `user_roles.findMany`.
- The webhook `rotate` method was not moved, because it carries the two existing
  `as unknown as` casts. `verify` moved without reordering anything: tenant and
  school scope, the CURRENT key, the challenge, the ceremony, then the
  compare-and-set consume, the audit and the activation in one transaction.
- The invitation token lifetime, hashing and audit writes did not move. Only the
  response projection moved.
- In `lms-video-webhook.service.ts`, signature authentication and account
  resolution stay in `receive`.

## Acceptance

- `cd backend && npx prettier --check <24 files>`: `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0 <24 files>`: exit 0, no output.
- `wc -l`: the counts are in the table above. The largest new helper is 146 lines.
  `python3 scripts/code-quality-subgates.py god-files`: `PASS: 8117 source files scanned with four per-tree floors`
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
  `shasum -a 256 backend/openapi.json` gives `4bc7a1444cb292de6242b300acf601736d3d14d60f2c8dc88a2e55f9f794ca29`
  both before and after. `git diff --quiet origin/dev -- backend/openapi.json` exits 0.
- Mutation check: changing `UPDATE_409.status` from 409 to 410 in
  `integrations-webhooks.controller.swagger.ts` made the freshness check fail
  (`FAIL: backend/openapi.json is stale.`, first difference
  `"409"` / `"410"`). The file was then restored byte-identically (`cmp` exit 0).
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`.
- `NODE_OPTIONS=--max-old-space-size=6656 npx tsc --noEmit -p tsconfig.build.json`: exit 0.
  Without the larger heap, tsc ran out of memory on this host.
- Jest (`--maxWorkers=3`), before → after:
  - communication: 2037 → 2037 (185 suites)
  - integrations: 625 → 625 (59)
  - messages: 354 → 354 (37)
  - onboarding: 347 → 347 (47)

  All passed.
- Specs outside these modules that name the files, plus `common/security-content`,
  `common/validation` and `common/controller-dto-swagger`: 883 passed and 1 failed
  (`fr-005-endpoint-conformance.spec.ts`, "every whole body/query binding is a
  validated DTO class"). That spec lists 41 unvalidated bindings, all in
  controllers this job did not touch (split2-k's namespace-import controllers:
  assessments, assignments, attendance, it-support and others). None of them is
  in this job's files.
- `node scripts/check-tenancy-invariants.mjs`: exit 0 (`214 current / 214 recorded identities`).
- `node scripts/scan-capped-result-completeness.mjs`: `capped-result completeness ratchet: PASS`.
- `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`.
- `node scripts/check-behavioural-proofs.mjs`: `PASS`.
- `bash scripts/semgrep-invariants-ratchet.sh` did not complete. It was run twice,
  and both runs stopped on Semgrep per-file timeouts in files this job did not
  touch. Run 1: `backend/src/common/errors/error-codes.ts: Timeout` and
  `backend/src/financial/financial.service.spec.ts: Timeout`. Run 2:
  `Semgrep scan errors: 1 (baseline 0)` / `backend/src/financial/financial.service.spec.ts: Timeout fingerprint=65ff1e665a4d`.
  The ratchet refuses a partial comparison, so no finding result was obtained.
- Suppression grep over this job's diff: 1 match,
  `+          ...(prior as unknown as WebhookSecretRevealDto),`. This is not a
  new cast. Prettier wrapped the existing line
  `if (prior) return { ...(prior as unknown as WebhookSecretRevealDto), secret: null };`
  in `rotate`. The cast count in `integrations-webhooks-keys.service.ts` is 2 on
  origin/dev and 2 now. No eslint-disable, prettier-ignore or ts-ignore/expect-error
  was added.
- A glob in one prettier run also reformatted the generated
  `integrations-webhooks.controller.delegation.spec.ts`. It was restored from HEAD
  with `git show HEAD:<path> > <path>` and is not part of this change.
