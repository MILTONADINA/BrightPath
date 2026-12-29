# Independent review of twelve changed agent declarations (batch b85, 2026-12-22)

`docs/security/AGENT_RUNNER_REVIEW.md` says a new digest does not replace a review. Commits 1e808f46c8 and 7451417442 (wording
edits from a prompt audit) changed twelve agent declaration files; the inventory digests were refreshed on this batch. An
independent read-only reviewer, who wrote none of the changes, compared each file on dev 4469c7f68e with the batch and answered
eight questions per file. Result: no file changes its name or routing description, its tool list or permissions, its model, an
MCP server or a hook; no file widens what the agent may do; no file weakens a refusal or a safety rule. Nine files change a
command or a path the agent is told to use (listed below); three change wording only.

| File | Lines | What changed | Command or path changed |
|---|---|---|---|
| `.claude/agents/code-quality-auditor.md` | +4 -4 | The dependency audit command went from npm audit (backend and portal) to pnpm audit, and permission to apply trivial fixes became report-only (the 'run the touched module's tests after' line went with the removed edit permission; the auth/payments/RLS prohibition remains). | yes |
| `.claude/agents/edge-function-auditor.md` | +3 -4 | The absolute path /Users/milton/Projects/BrightPath became 'this repository' and three historical round references were removed; the rules themselves are unchanged. | yes |
| `.claude/agents/flutter-native-auditor.md` | +5 -4 | The signing DEFECT definition was rewritten to name the BRIGHTPATH_ALLOW_NON_PUBLISHABLE_RELEASE=true opt-in and build.gradle.kts, and 'ALWAYS set FLUTTER_SUPPRESS_ANALYTICS=true (Windows hang workaround)' became 'Set ... as CLAUDE.md's local-quirks note says'. | yes |
| `.claude/agents/frontend-surface-auditor.md` | +5 -5 | The bundle command 'vite build --report' became the portal's build:analyze script, the '360-route' figure was removed, and behaviour-preserving edits became report-only (the 'run affected vitest after every edit' line went with the removed edit permission). | yes |
| `.claude/agents/observability-gaps-auditor.md` | +1 -1 | 'walk EVERY SG-1..SG-24 + SD-1..SD-6 entry' became 'walk EVERY SG- and SD- register entry'. | no |
| `.claude/agents/pentest-operator.md` | +1 -1 | npm audit became pnpm audit; the local/staging-only scope, production refusals and the authorization gate for steps 7-8 are present at head and untouched by this diff. | yes |
| `.claude/agents/prisma-schema-verifier.md` | +1 -1 | The source-of-truth schema path went from the absolute main-checkout path to backend/prisma/schema.prisma in the checkout the agent was started in. | yes |
| `.claude/agents/rls-migration-reviewer.md` | +2 -2 | Two sentences of advisor-sweep history were removed; the hard reject, its exceptions and the index rule are unchanged. | no |
| `.claude/agents/security-auditor.md` | +1 -1 | The parenthesis '(not BetterAuth)' was removed. | no |
| `.codex/agents/docs-reconciler.toml` | +5 -4 | Hard-coded route count, dependency version and 99/99/99/80 coverage figures were replaced by a reference to docs/audit/VERIFICATION.md section 9 and an instruction to re-measure. | yes |
| `.codex/agents/pentest-operator.toml` | +11 -5 | npm audit became pnpm audit, and steps 7-8 (injection, load and resilience) now require the engineer's own explicit authorization under .claude/skills/pentest/SKILL.md or are reported NOT TESTED, which narrows the agent (the same wording as the .claude copy at head). | yes |
| `.codex/agents/recon-cartographer.toml` | +5 -5 | Dated 'ground facts' told to be trusted over older docs became architecture facts where AGENTS.md wins and every count is measured fresh, with coverage floors now referenced in docs/audit/VERIFICATION.md section 9; the read-only, no-writes, no-network rule is outside the diff and unchanged. | yes |

Checked by the CTO after the review: the one other changed path the reviewer found, `.claude/skills/masterpiece-round/SKILL.md`
(skills are not in the inventory), differs by one line of wording ("graph-selected node" became "selected work item"); the portal
script the frontend auditor now names is `build:analyze` in `apps/portal/package.json` (the production build followed by the
bundle visualizer); the note the Flutter auditor cites is present in `CLAUDE.md` on this batch.

Limits the reviewer stated: the effective tool permissions of the three Codex agents are inherited and were not verified; the
referenced documents were not read for content. Follow-up, not done here: the inventory does not cover skill and command files.
