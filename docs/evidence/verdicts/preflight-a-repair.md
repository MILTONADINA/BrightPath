VERDICT: FIX — every earlier finding that asked for a repair is repaired and the SEC-132 sanitizer withstood all my nested, encoded and oversized attacks, but on in-app the new output escaping turns every apostrophe, quote and `&` into a visible entity in clients that render plain text, and the G3.6 evidence row still says the entity bypass is open.

Branch `feature/b80-cloud7-repair-preflight-a-20261218` at 7ba0667de, BASE d282045cd9 (`git merge-base --is-ancestor` exit 0), 9 commits, 14 files, +1404/-33. Verified 2026-12-18 by an independent cloud worker. I read every hunk. Most of the review went to f8c98e196 (SEC-132) and 7ba0667de (repair).

## Earlier verdict (docs/evidence/verdicts/preflight-a.md)
- F1 (the "not preceded by a letter" guard had no test): REPAIRED. There are anchors for `0javascript:`, `_javascript:`, `9data:` and `_vbscript:` (`G3.6.rich-text-property.spec.ts:222-225`). My M1 (put the guard back to `\b`) now fails with `Tests: 4 failed, 22 passed`.
- F2 (G1.5 count): REPAIRED. The row now says 16. `node --test scripts/g1-5-stale-examples.test.mjs` gives `# pass 16`, which equals the floor at `ci-local-gates.sh:1997`.
- F3 (idempotency checked on in_app only): REPAIRED. `it.each(SURFACES)` at spec:151 covers all three surfaces, and spec:476 covers the entity inputs.
- F4 (`java<b>script:1` keeps a bare tag that splits the text): still a note. In_app/email return `java<b>script:1`. It is inert as markup.
- F5 (prose loss) and F6 (unclosed kept tag at the cap): unchanged notes. `Your data: is ready` becomes `Your  is ready`, and `Wikipedia:Data: x` becomes `Wikipedia: x`.
- F7 (750 ms budget): unchanged note. My worst 100k-200k flood took 53 ms.

## Findings
1. should-fix: the in-app display regresses. `rich-content-allowlist.helper.ts:241` (`escapeMarkupText`) now also escapes `&`, `"` and `'` on `in_app`. The INV-SEC-271 renderer trace names the email relay as the only HTML sink. In-app output is shown as a plain-text node: `apps/portal/src/components/parents/CommunicationCenter.tsx:223` uses `{message.content}`, nothing in `apps/portal/src` decodes entities, and `apps/flutter/pubspec.yaml` has no HTML widget. My probe on the branch: `s("L'élève a 5 < 7 & c'est \"ok\"",'in_app')` → `L&#39;élève a 5 &lt; 7 &amp; c&#39;est &quot;ok&quot;`. Stored content (`sanitizeStoredRichContent`, version 4) persists that form. On BASE only `<` and `>` were escaped, so this is a new, common, user-visible corruption, worst in French and English text. Repair: escape only for the HTML sink (email) and keep in_app plain text that is reference-free, or decode at the plain-text renderers. Either way it needs a test of the exact rendered string. Related change in meaning: typed `&lt;b&gt;bold&lt;/b&gt;` now becomes a real `<b>bold</b>`.
2. should-fix: the evidence is stale. `docs/evidence/preflight-v1-classification-20261217.md:79` (G3.6) still says "sanitizer version 3" and "Open: entity-encoded schemes (`javascript&#58;`, ...) survive as text". The branch closes both points (version 4, INV-SEC-271). The row must state the current state and carry the renderer-trace result.
3. note: the census sweep (INV-SEC-272) covers `backend/src` and `supabase/functions` only, which is the scope T4 gave. `apps/portal/src/lib/communications/email/helpers.ts:5-10` is a single-pass `stripHtml` stripper (lazy `<script>.*?</script>` with no `s` flag, then `<[^>]+>`). It is exported by `email/index.ts:2` and has no production caller (grep). This is pre-existing and not rendered, but no class check covers portal or `deploy/selfhost`.
4. note: a scheme word preceded by a letter is kept by design (`xjavascript:1` and `jajavascript:vascript:1` are returned unchanged). It is inert as a URL scheme. A linkifier that matches inside words would need its own guard.
5. Security review: no backend query, scope or authorization path changed. The census and the G3.3 change are test-only. Every pass is linear and capped (decode 8, drop/scheme/join 32) and fails closed by a cut. The version change 2→4 fits the DB check `sanitizer_version >= 1` (`20261110124056_conversation_message_versions.sql:25`).

## My attacks (ts-node probe on the branch helper; in_app/email/sms, each also checked for second-pass idempotency)
Inputs: 40 shapes, decoded 0-2 times by a renderer model; none produced an active scheme or a non-allowlisted opener. Every second pass was idempotent. Samples:
- Nested and spliced: `javas<x>cript:1`→`1`; `<scr<script>ipt>alert(1)</script>`→`scr`; `<&x;img src=x>`→``; `&#5<x>8;`→`8;`.
- Encoded: `jav&#x61;script:1`, `javascript&#58;1`, `&#0000106;avascript:1`, `&#106avascript:1`, `java&Tab;script:1`, `java&NewLine;script:1`, `dat&#x0D;a:`, `&amp;amp;#106;avascript:1`, `&#38;#38;#106;avascript&#58;1`, `javascript&nbsp;:1` → all `1` (or `text/html,1`).
- Markup: `&ltscript&gtalert(1)` and `&#x3C;img src=x onerror=1&#x3E;` both → ``. `<b onclick=x>hi</b>` → `<b>hi</b>`. `&#1;0&#2;` (forged placeholder) → `0`. `&#x110000;` → `\ufffd`.
- Oversized (100k-200k chars): nested `javascript:` ×100000, split `jav`×50000+`ascript:`×50000, `&amp;`×100000+payload, `&#106;`×100000, `<b`×100000, `<`×200000+`script>`, `&`×200000+`#58;`, and mixed ×30000. All ≤10000 chars, inert, 5-53 ms.

## Commands (worktree of 7ba0667de)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 46.9s` (exit 0)
- `npx jest <11 specs importing rich-content-*> src/common/security-content conversation-message-history messages-sanitized-send G3.3.catalogue-scope-census` → `Tests: 891 passed, 891 total` (39 suites, exit 0)
- `node --test scripts/g1-5-stale-examples.test.mjs` → `# pass 16` (floor 16). `node --test scripts/g1-2-atomic-register.test.mjs` → `# pass 3` (floor 3)
- `bash -n scripts/ci-local-gates.sh` → exit 0. Both floor lines are followed by their own `[ $? -ne 0 ] && fail=1` (lines 1998, 2002)
- `node scripts/check-spec-traceability.mjs` → `PASS` (exit 0)
- `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` → exit 0, no output. At 6656 the earlier verdict hit a heap OOM, so I used 12000.
- `eslint` on both helpers, the property spec and both census specs → exit 0
- Suppression scan of the added lines → none. Removed assertions: 2 (`toBe(2)` version checks), both re-targeted. No baseline or floor lowered.
- No controller or DTO changed, so OpenAPI is unaffected.

## Mutation proofs (mine; each file restored with `cp` from a saved copy, `cmp` equal, `git status` clean)
- M1 scheme guard `(?<![a-z])` → `\b`: property spec `4 failed, 22 passed`
- M2 decode step removed: `4 failed, 22 passed`
- M3 `settleJoins` replaced by a single bracket pass: `15 failed, 11 passed`
- M4 quote escaping (`'`→`&#39;`) removed: `3 failed, 23 passed`
- M5 control-character strip after decoding removed: `6 failed, 20 passed`
- M6 tab/LF/CR inside scheme words no longer recognised: `4 failed, 22 passed`
- M7 legacy no-semicolon prefixes disabled: `1 failed, 25 passed`
- M8 new unreviewed `x.replace(/<[^>]*>/g,'')` file in backend/src: census `1 failed, 2 passed`
- M9 stale reviewed entry added: census `1 failed, 2 passed`

## Collisions
INV-SEC-271/272 were reserved for T4 (`cloud-tasks/T4-sanitizer-entities-and-sweep.md`). INV-VERIFY-181..183 and INV-SEC-271/272 appear on no other of the 74 `feature/b80-*` branches listed by `git ls-remote`, except `cloud3-sanitizer-sweep-20261217` and `cloud3-verdict-preflight-a-20261217`, which are this branch's own ancestry (`merge-base --is-ancestor` exit 0). They are not on `first-school-integration-20261215`, whose highest id is INV-SEC-262. The range adds no new gate number.

## Not run here
- Docker canonical backend battery and coverage floor: no Docker.
- Full `scripts/ci-local-gates.sh`.
- Edge-function Deno tests: no edge function changed.
- Live portal or Flutter rendering: finding 1 is shown from source and the helper output, not from a screenshot.
