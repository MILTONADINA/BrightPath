REPAIR preflight-a-repair: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: (1) may in-app output carry raw "<" and ">" (it is shown as plain text), which needs INV-VERIFY-182's in-app angle-bracket property narrowed to "no markup opener"? Safe default kept: in-app still encodes only < and >, so portal/Flutter show "5 &lt; 7" as before version 4.

DELIVER: feature/b80-cloud7-repair-preflight-a-repair-20261218 (head SHA: see `git log -1`; report is in the fix commit).
BASE: feature/b80-cloud7-repair-preflight-a-20261218 @ 7ba0667de3bf (reviewed tip). Verdict: feature/b80-cloud3-verdict-preflight-a-repair-20261217 @ 89b68b4c3.

## What changed
- Finding 1 (should-fix, in-app shows `&#39;`, `&amp;`, `&quot;`): reproduced on BASE: `L'élève a 5 < 7 & c'est "ok"` -> `L&#39;élève a 5 &lt; 7 &amp; c&#39;est &quot;ok&quot;` (in_app). Cause: `sanitizeAllowlisted` applied the HTML encoder to every non-SMS surface. Fix: one per-sink encoder (`OUTPUT_ENCODING`, `rich-content-allowlist.helper.ts`): email (the only HTML sink, renderer trace) = `escapeMarkupText` (& < > " '); in_app = new `escapeAngleBrackets` (< > only, the pre-version-4 in-app contract); sms = none. `&` and quotes stay as typed in-app; that is safe because the settle loop already removed every `&` that starts a reference and every `<` that opens markup. Now: in_app `L'élève a 5 &lt; 7 & c'est "ok"`; email `L&#39;élève a 5 &lt; 7 &amp; c&#39;est &quot;ok&quot;`. Sanitizer version 4 -> 5 (DB check `>= 1` holds).
- New suite "ordinary text round-trips on every surface (escaped exactly once)" in `G3.6.rich-text-property.spec.ts`: 6 ordinary texts (French/English apostrophes, quotes, &, < >, emoji, newline): in_app shows the text after its two bracket entities and has no `&amp;/&quot;/&#39;`; email decodes once to the text with no double encoding; sms equals the text; stored = in_app; second pass idempotent; plus exact rendered strings per surface.
- Re-targeted (not deleted): the in_app half of "every & < > and quote is escaped" became "in_app: only < and > are encoded and no other reference is left for a renderer to decode" (email half unchanged); the length-cap test's in_app branch checks no half `&lt`/`&gt` and no other reference; the `&amp;` meaning anchors moved to email and in_app got its own anchors; version pins 4 -> 5 in fr-025-stored-rich-content, messages-sanitized-send, conversation-message-history specs.
- Every attack property is unchanged and green (no active scheme / no foreign opener after 0-2 decodes, no angle bracket outside bare tags, idempotence, floods, regression anchors).
- Finding 2 (should-fix, stale G3.6 row): `docs/evidence/preflight-v1-classification-20261217.md:79` now states SEC-132 fixed (INV-SEC-271/272), the renderer trace, version 5 per-sink encoding and the open bracket question.
- INV-SEC-271 normative/falsifier/enforced-by restated per sink with the round-trip requirement. No new clause id or gate.

## Commands (last lines)
- `npx jest <11 rich-content specs> src/common/security-content conversation-message-history messages-sanitized-send G3.3.catalogue-scope-census` -> `Tests: 907 passed, 907 total` (39 suites, exit 0)
- `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` -> exit 0, no output (6656 OOMs, per the verdict)
- `eslint` on both helpers and the 4 changed specs -> exit 0
- `node --test scripts/g1-5-stale-examples.test.mjs` -> `# pass 16`; `g1-2-atomic-register.test.mjs` -> `# pass 3`
- `bash -n scripts/ci-local-gates.sh` -> exit 0 (no gate or floor changed); `node scripts/check-spec-traceability.mjs` -> `PASS`
- suppression grep over added lines -> exit 1 (none)

## Mutation proofs (G3.6 property spec, 42 tests; restored with cp, cmp equal, final `42 passed`)
- M1 in_app encoder = full HTML encoder (the reported bug) -> `10 failed, 32 passed`
- M2 in_app encoder = identity -> `4 failed, 38 passed` (angle-bracket attack property among them)
- M3 email encoder = brackets only -> `4 failed, 38 passed`
- M4 email encoded twice -> `8 failed, 34 passed`

## Notes not repaired (listed)
- Note 3: `apps/portal/src/lib/communications/email/helpers.ts:5-10` single-pass `stripHtml`, no production caller; INV-SEC-272 census covers only backend/src and supabase/functions. Extending the census to apps/portal and deploy/selfhost needs reviewed entries: separate task.
- Note 4: scheme word after a letter kept by design (`xjavascript:1`). F4/F5/F6/F7 unchanged notes.
- New note: an unknown `&name;` decodes to nothing by design, so `AT&T;` becomes `AT` on every surface (prose loss like F5).
- New note (pre-existing, outside this diff): `platform/platform-bulk.service.ts:44` sends a platform-admin body as raw email HTML without the email sanitizer.

## Not run in the cloud environment
- Docker canonical backend battery and coverage floor (no Docker); full ci-local-gates.sh; live portal/Flutter rendering (shown from source and helper output).

## LESSONS
- One encoder for "markup surfaces" corrupted a plain-text sink | per-sink OUTPUT_ENCODING | `rich-content-allowlist.helper.ts:242` (BASE) chose encoding by "not SMS" instead of by renderer | round-trip suite (exact shown string per surface, escaped once) | M1, M4
- `AT&T;` sample lost text | sample changed to `AT&T:`; listed as note | `rich-content-entities.helper.ts` unknown-name rule | none added (by design, needs a product decision if it matters) | n/a
