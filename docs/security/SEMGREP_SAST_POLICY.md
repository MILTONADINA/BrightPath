# Semgrep SAST candidate for the private repository

**Status:** local policy candidate. Independent security and governance review,
publication through the protected workflow-change route, and an exact-head
hosted run remain open. A local scan is evidence for these candidate bytes only.

GitHub CodeQL code scanning cannot run for this private personal repository
without GitHub Code Security. The `sast-semgrep` job uses Semgrep
Community Edition in a pinned container and public registry rules. It needs no
Semgrep account, paid scanner subscription, repository secret, or GitHub code
scanning upload. GitHub Actions minutes remain subject to the account's quota.
The CodeQL job is removed from `security-scan.yml`; the other dependency,
secret, and license jobs remain. `security.yml` runs the SAST job on every
`main`/`dev` push and PR, weekly, and by manual dispatch, with no path filter or
conditional skip. Its stable check context is `sast-semgrep`. The current
`main` protection does not list it as required and `dev` is unprotected;
making this check merge-blocking in both branches requires an owner change to
GitHub branch protection after the hosted run is reviewed.

The registry scan covers NestJS and portal source using the existing TypeScript,
Node.js, JWT, secrets, and OWASP rulesets. The multi-platform image digest is
pinned at Semgrep 1.172.0. Every tracked application file with a supported JavaScript,
TypeScript, or JSON suffix in `backend/src` and `apps/portal/src` must appear in
`paths.scanned[]`; the existing per-root floors
of 3,000 and 2,500 files also apply. The existing exclusion of portal test
fixtures is explicit in `.semgrepignore`; their test jobs remain separate.
BrightPath's `pages/vendor` is application code, so the same file overrides
Semgrep's default `vendor` directory skip. Fatal scanner exits and any new or changed
scan-error fingerprint fail. The two generated Supabase type parser gaps are
recorded in `scripts/semgrep-errors-baseline.json` as open parser debt and may
only shrink. New ERROR findings fail. The six existing WARNING findings are
recorded by rule, path, span, message, and source in
`scripts/semgrep-registry-findings-baseline.json`; they remain open and cannot
pay for a new or changed warning. The repository's own invariant ratchet also
runs in the same required job.

If tracked `scripts/masterpiece` source is present, a second scan uses the same
rules plus the Python pack. It targets `.py`, `.mjs`, `.js`, `.cjs`, `.ts`,
`.tsx`, and `.jsx` files. The 2 MB target limit includes the current 1.16 MB
`control_plane.py`; a larger future file fails the exact tracked-file coverage
check. A 120-second per-rule timeout is paired with zero tolerance for reported
timeouts. Every supported tracked file must appear in `paths.scanned[]`, and
every graph finding and scan error fails. When graph source is absent, the
report carries an explicit absent marker and makes no graph coverage claim.
No graph finding is baselined in this candidate.

Both raw JSON reports and scanner statuses are uploaded as private Actions
artifacts for 30 days before their ratchets run. The reports and exact commit
identify what was actually analyzed; a green check alone does not prove a
broader release state. Semgrep Community Edition does not provide CodeQL's
analysis or a GitHub Security-tab alert workflow for this repository. Shell,
Dart, and Prisma syntax are outside this registry scan; the separate Flutter
money and Prisma invariant checks retain their own scope. The public Semgrep
registry packs are resolved at run time and can change without a repository
commit. A pack change that adds findings or errors fails the ratchets, but a
pack that silently removes rules is not prevented by these checks. Freezing
rule bytes and reviewing the remaining warnings are separate security work.

Reference: [GitHub's private-repository CodeQL limitation](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement)
and [Semgrep's Community Edition CI example](https://semgrep.dev/docs/semgrep-ci/sample-ci-configs).
