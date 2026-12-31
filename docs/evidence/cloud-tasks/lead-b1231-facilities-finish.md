# b1231 finish: security appointments (J129 to J133)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-screens-facilities-evidence` (6cd577bd0a). Deliver ONE new branch `feature/cloud-b1231-security-appointments`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-security-appointments-report.json` (verdict DONE or PARTIAL, head, ONE line each for J129, J130, J131, J132, J133, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## RULING (CTO, PROVISIONAL). Spec rows and failing tests first.
The appointment source is the existing two-person approver mechanism, nothing new.
- security.work_order_types and security.facility_safety become families of the school's approver menu (approver-grants/approver-families.ts, as the record screens do): one administrator nominates a named person at a named school, a second confirms; the stored grant that results is the appointment. The 503 "Appointment source not available" goes; without a grant it is 403.
- Work-order types: drafter with the stored drafting grant; publisher is another person with the appointment.
- Safety decisions: only a person with the safety appointment, never the one who reported or carries out the work order. A "stop use" decision takes effect at once by one person; releasing the place again needs a second one.
- security.retention_policy, entry_procedure and round_assignments (J129 J130 J131): check on the real chain whether draft AND publish work for a named grant holder from the menu; round appointments still have no menu binding (approver families: check lines for them): add what is missing.
- Report-card delivery routes with @Roles() empty belong to another lane: leave them.
Catalogue rows for all calls of these screens, admit and refuse tests.
Also fix the HIGH and MEDIUM findings of docs/evidence/cloud-reports/b1231-verify-facilities-report.json on origin/feature/cloud-verify-b1231-facilities (look again before your report).
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

## CTO (05:25)
Incident summaries belong to the school where the incident happened, for ever: a reporter who moves takes nothing along, and a reviewer sees only their own school. HIGH.
