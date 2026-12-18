VERDICT: ACCEPT — both row-builds should-fix findings are repaired: a real Space press now toggles the FR-005 acknowledgement with no click, and the confirm step's recipient and destination rows are asserted. My mutation of each now fails the tests, where before it survived.

Reviewed: BRANCH feature/b80-cloud7-repair-row-builds-20261218 @ 0249dcff3. Old verdict: docs/evidence/verdicts/row-builds.md on origin/feature/b80-cloud3-verdict-row-builds-20261217 (2 should-fix, 3 notes). Repair commits: 8cd46eddc (fix) and 0249dcff3 (report) on the old tip 0710cece4.
BASE: origin/feature/first-school-integration-20261215 is not on origin (`git fetch` -> `couldn't find remote ref`). So I used the old verdict's BASE, dc0ed2501, which is an ancestor (`git merge-base --is-ancestor` -> exit 0). Range: 4 commits. The repair diff touches 5 product/test files (+56/-6) and the report. Verifier: cloud V run 2026-12-18, independent of the repair worker.

## Old findings
1. Finding 1 (Space test): REPAIRED. AuditExportWizard.test.tsx:89-104 drops the fireEvent keyDown/keyUp and the click. It uses `userEvent.setup()` `keyboard(' ')` twice and asserts checked then unchecked, with Next enabled then disabled. My M1 shows it now detects a checkbox that ignores Space; the old test could not.
2. Finding 2 (recipient/destination confirmation): REPAIRED. The created-request test (AuditExportWizard.test.tsx:128-133) asserts on the Confirm step, before Create export is clicked, that the `<dt>Recipient:</dt>`/`<dd>` pair reads `External auditor` and the Destination pair reads `Encrypted share`, and that `createAuditExport` was not yet called. My M2 and M3 both fail it.
3. Note 3: REPAIRED. security-audit-fr-005.row-proof.spec.ts:140 now scopes its title to "purpose revalidation part" and names the files that prove the other parts.
4. Note 4: PARTLY. AuditEvidenceDownloadWarning gains `unavailable` (Download `disabled={!acknowledged || unavailable}`), and AuditExportResult.tsx:138 passes `!online || expired`. A new test (AuditExportResult.test.tsx:74) re-renders offline with the dialog open and asserts a disabled Download and no request. The raw `organization_id` in the scope label remains (it needs a school-name lookup). The worker listed this, and I agree it is a note, not a defect.
5. Note 5 (B1 items with no commit): unchanged. It is out of this repair's scope, and the worker says so.

## New findings
1. note — AuditEvidenceDownloadWarning.tsx:80: when `unavailable` disables Download, the dialog does not say why (offline or expired). A screen-reader user meets a silently disabled button. Suggest a short status line. This is not a regression: before, the confirm was enabled and the request failed through the error path.
2. note — AuditExportResult.tsx:52: `expired` is `snapshot.status === 'EXPIRED'`, a snapshot field. It does not flip while the dialog stays open past `expires_at`. The backend still refuses an expired retrieval (proven by feature-78-audit-export-lifecycle.spec.ts:139), so no bytes leak.
3. note — AuditExportResult.tsx is not prettier-clean (`prettier --check` exit 1). It was already dirty at dc0ed2501 (same check on `git show dc0ed2501:...` -> exit 1), so this is pre-existing. The other 4 changed portal files and the backend spec are clean.
4. note — no clause id, gate number, floor or baseline is added or changed, so there are no collisions. The new code contains no suppression and deletes no assertion: the removed `fireEvent.click(ack)` was the defect itself, and stronger assertions replace it. File sizes are within the portal cap of 300 (86/147/177 lines).

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 1m 8.6s` (exit 0)
- portal `npx vitest run src/pages/security/audit-evidence/ src/components/security/` -> exit 0, `Tests  17 passed (17)`
- portal `pnpm run typecheck` -> exit 0, `PASS`; `npx eslint` on the 4 changed portal files -> exit 0
- backend `npx prisma generate` -> exit 0; `npx jest` security-audit-fr-005.row-proof + bp-audit-export-001-proof-b + feature-78-audit-export-lifecycle -> exit 0, `Tests: 14 passed, 14 total`
- backend `npx eslint` and `npx prettier --check` on the changed spec -> exit 0, `All matched files use Prettier code style!`
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0

## Mutation proofs (I restored each file by copying the saved copy back; the suite was then `17 passed` and `git status --short` was empty)
- M1: the acknowledgement input's `slotProps.input` gets onKeyDown/onKeyUp that preventDefault on Space -> exit 1, `1 failed | 16 passed`; the keyboard test fails with `expected false to be true`. My first attempt put the handlers in `inputProps`, which MUI's `slotProps.input` overrides, so it changed nothing (17 passed). That run is not counted.
- M2: the Recipient row shows `form.destination` (AuditExportSteps.tsx:145) -> exit 1, `1 failed | 16 passed`.
- M3: the Destination row is deleted (AuditExportSteps.tsx:146) -> exit 1, `1 failed | 16 passed`.
- M4: the warning ignores `unavailable` (`disabled={!acknowledged}`) -> exit 1, `1 failed | 16 passed`.

## Not run here
- Backend `npm ci --workspaces=false` fails (`npm ci can only install packages when your package.json and package-lock.json ... are in sync`). This is the pre-existing lock drift noted in the deps-2 verdict. Jest ran on the pnpm-installed backend modules.
- Not run: portal Playwright e2e, the full portal vitest suite, the full ci-local-gates.sh, the canonical Docker backend battery (no Docker daemon), and a merge test against first-school-integration-20261215 (the branch is absent on origin).
