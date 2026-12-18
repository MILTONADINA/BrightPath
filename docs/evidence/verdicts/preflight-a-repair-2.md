VERDICT: FIX — both earlier findings are repaired, and the sanitizer held against every attack I tried on every surface. Apostrophes, quotes and `&` now reach the reader unchanged in-app. Angle brackets still do not: the reader sees `&lt;` in-app, and SMS drops `<` and `>`. The new INV-SEC-271 rule "ordinary text MUST round-trip" and its test only pass because the test models a client decode that no client performs.

Branch `feature/b80-cloud7-repair-preflight-a-repair-20261218` @ c7f3a8a27. BASE c3de3d9e88: `origin/feature/first-school-integration-20261215` no longer exists, so I used the merge-base with `origin/feature/b80-integration-wave1-20261218`, which is an ancestor (exit 0). The new work is one commit on the reviewed tip 7ba0667de (9 files, +192/-36). I read every hunk. Verified 2026-12-18 by an independent cloud worker.

## Earlier verdict (docs/evidence/verdicts/preflight-a-repair.md @ 89b68b4c3)
- F1 (in-app turned `'`, `"`, `&` into visible entities): REPAIRED for those three characters. `OUTPUT_ENCODING` (`rich-content-allowlist.helper.ts:47`) gives in_app `escapeAngleBrackets` and email `escapeMarkupText`. The probe gives `L'élève a 5 < 7 & c'est "ok"` → in_app `L'élève a 5 &lt; 7 & c'est "ok"`. The `<` part is finding 1.
- F2 (stale G3.6 evidence row): REPAIRED. `preflight-v1-classification-20261217.md:79` states version 5, INV-SEC-271/272, the renderer trace and the bracket question that is still open.
- F3 (portal `email/helpers.ts:5-10` `stripHtml`, census covers only backend and supabase): unchanged note. F4 (`java<b>script:1`), F5/F6 (prose loss, unclosed tag at the cap) and F7 (budget) are unchanged notes.

## Findings
1. should-fix: in-app angle brackets do not round-trip for the reader. The test hides this.
   - Every in-app sink shows the text as-is: portal `apps/portal/src/components/parents/CommunicationCenter.tsx:223` renders `{message.content}`, and Flutter `apps/flutter/lib/features/messaging/widgets/message_bubble.dart:78-79` renders `Text(message.content)`. Neither decodes entities (grep over `apps/portal/src` and `apps/flutter/lib`).
   - So `5 < 7` is shown as `5 &lt; 7`, and `Mr. O'Neil -> 4B` as `-&gt;`. This has been true since BASE (c3de in_app `a &lt; b &gt; c`), but the branch now asserts the opposite.
   - The test's reader model `showInApp` (`G3.6.rich-text-property.spec.ts:591-592`) decodes `&lt;` and `&gt;`. No client does that.
   - The spec says the same: "what each sink shows equals what was typed (in-app after its two bracket entities)".
   - My MF sets `showInApp` to identity, which is what the clients do: `Tests: 3 failed, 36 skipped, 3 passed` (`-t "in_app shows"`).
   - Repair, either of:
     - (a) In-app emits raw `<` and `>`. That is safe in text nodes, and is the CTO decision the worker's report asks for (narrowing INV-VERIFY-182).
     - (b) Portal and Flutter decode exactly those two entities at render. `apps/portal/src/pages/alumni/consent/alumni-consent-view-model.ts:168` (`plainTextFromServer`) is a precedent. This needs a render test of the exact string.
     - Either way, the test must model the real client.
2. should-fix: the new INV-SEC-271 MUST "Ordinary text MUST round-trip" is falsified at HEAD while the gates pass. The round-trip suite skips the failing cases.
   - SMS drops brackets, and the meaning changes: `Score >= 50 <- pass` → `Score = 50 - pass`, `5 < 7` → `5  7`. The suite filters these inputs out (`ORDINARY_TEXT.filter((t) => !/[<>]/.test(t))`, spec:613).
   - Ordinary prose is lost by design on every surface: `If x<y and y>z` → `If xz`, `note: data: is due` → `note:  is due`, `AT&T; Johnson` → `AT Johnson`, `C&A;D` → `CD`.
   - Typed entity text changes meaning: `Use &amp; for "and"` reads `Use & for "and"` on every surface. Until BASE it read `&amp;` in-app.
   - All but the last were already true at c3de3d9e88 and 7ba0667de (my side-by-side probe of the three versions). This commit wrote the clause that they now falsify.
   - Repair: list the designed exceptions in the clause (SMS brackets, scheme words, unknown references, tag-like `<...>` spans, decoded references). Alternatively, change the behaviour and add these inputs to the suite unfiltered.
3. note: in-app output now stores raw `&`, `"` and `'` (sanitizer version 5).
   - I traced the HTML sinks and found no stored in_app body placed into HTML:
     - the email relay sanitizes the DTO with `'email'` (`communications-email-relay.helper.ts:65`);
     - notification email escapes the raw message (`email-templates.service.ts:62`);
     - `platform-bulk.service.ts:44` sends a raw platform-admin body. That is pre-existing, outside this diff, and the worker already noted it.
   - A future HTML consumer of stored content must use the email encoder, not the stored form.
4. note, merge: this branch and `feature/b80-cloud7-repair-release-receipts-repair-20261218` conflict.
   - `git merge-tree --write-tree` reports CONFLICT in PLATFORM_INVARIANTS_SPEC.md.
   - Both branches touch the G1.5 checker, test and floor. Here the floor is 16 (`# pass 16`); there it is 7.
5. Security: no backend query, scope or authorization changed. The change affects only the output encoding. The version bump 4→5 fits the DB check `sanitizer_version >= 1`.

## My attacks (ts-node probe on the HEAD helper; in_app/email/sms; each output decoded 0, 1 and 2 times with `entities@8.1.0` decodeHTML and parsed with `parse5@8.0.1`)
- Inputs: the 19 earlier shapes; 27 new shapes aimed at the raw `&` that in-app now keeps; 3 at the 10k cap; 20,000 seeded random strings over 47 tricky tokens.
- New shapes include: `&<x>lt;script&<y>gt;`, `&amp<x>;lt;img src=x onerror=1&amp;gt;`, `&<b>#106;avascript:1`, `&#<i>106;avascript:1`, `&l<x>t;img`, `&am<x>p;lt;script`, `&#x26;lt;script&#x26;gt;`, `&#x26;#x6a;avascript:1`, `&<!-- -->lt;img`, `&<?x>lt;img`, `"><img src=x onerror=1>`, `'onmouseover=alert(1) x='`, `<b>&</b>lt;script>`, `&<br>lt;script`, `\u0001 0\u0002<script>`.
- Results:
  - Active scheme after any decode round: 0.
  - parse5 elements that are not allowlisted, carry an attribute, or are comments: 0.
  - Second-pass non-idempotence: 0.
  - In-app output (bracket entities blanked) that a decoder changes: 0.
  - Email unescaped `&`, quote or bracket outside bare tags: 0.
- My regex "opener" heuristic flagged 44 outputs of the form `&lt;<b>img`. parse5 shows they are text followed by an allowlisted `<b>`, an artefact of removing the bare tag inside my heuristic. They are not findings.
- Floods (`&<x>lt;`×30000, `&amp<x>;`×30000+`javascript:1`, `<b>&`×50000, `'"&`×70000, three surfaces): 228-303 ms in total.

## Commands (worktree of c7f3a8a27)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 57.3s` (exit 0)
- `npx jest <13 specs importing rich-content-*/conversation-message-sanitizer> src/common/security-content conversation-message-history messages-sanitized-send fr-025-stored-rich-content G3.3.catalogue-scope-census` → `Tests: 907 passed, 907 total` (39 suites, exit 0)
- `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` → exit 0, no output
- `eslint` on both helpers and the 4 changed specs → exit 0
- `node --test scripts/g1-5-stale-examples.test.mjs` → `# pass 16` (floor 16; this commit changes no script or gate)
- `bash -n scripts/ci-local-gates.sh` → exit 0. `node scripts/check-spec-traceability.mjs` → `PASS`, exit 0
- Suppression grep over the `+` lines of c3de3d9e88..HEAD → exit 1 (none).
- Removed `expect` lines in the repair: 5, each re-targeted to email/in_app branches or to version 5. No assertion was lost.
- No controller or DTO changed, so OpenAPI is unaffected.

## Mutation proofs (mine; restored with cp from saved copies, `cmp` equal, `git status` clean, final `42 passed`)
- MA: in_app encoder = `escapeMarkupText` (the old bug) → `10 failed, 32 passed`
- MB: in_app encoder = identity → `4 failed, 38 passed`
- MC: `escapeAngleBrackets` stops encoding `>` → `2 failed, 40 passed`
- MD: email encoder = `escapeAngleBrackets` → `4 failed, 38 passed`
- ME: version 5→4 → version-pin specs `3 failed, 15 passed`
- MF (finding 1): test reader model `showInApp` = identity (the real clients) → `3 failed`

## Collisions
The repair adds no clause id and no gate number. INV-SEC-271/272 and INV-VERIFY-181..183 are as reported in the earlier verdict: present only in this branch's own ancestry.

## Not run here
- Docker canonical backend battery and the coverage floor (no Docker); the full `scripts/ci-local-gates.sh`.
- Live portal or Flutter rendering: finding 1 rests on the source of the render sites and on the helper's output, not on a screenshot.
