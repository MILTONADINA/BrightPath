# b1229 cloud re-check: reads integration (integration 4)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-integration-4-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must start with `00514d7cf1`; else stop
> and report. DO NOT MERGE dev. Deliver ONE new branch `feature/cloud-verify-b1229-integration4-00514d` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-b1229-integration4-00514d-report.json`; push only that branch; no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier: try to prove the work wrong. Judge ONLY what changed since `744e86ccf6` (its earlier verdict is below).
Dev's price-list reds (BM-228) are not this piece's.

a) Ledger BM-216 as built: ONE chooser, `DraftAssessmentList` (FR-022); the `AssignedAssessmentPicker`, the typed "Assessment ID" field and the
   role-gated name read are gone; the FR-022 read returns both kinds by the relationship that draft and submit enforce, proven on the real route
   with stored grants only. Say WHO is admitted to that read, and whether anyone is admitted who cannot draft.
b) Each deleted test title and where its assertion lives now (builder's map: titles 1 to 4 in `routes/FR-022.grade-entry-list`; title 4 is said
   to be covered by title 3's empty list: is it). Title 5 ("says when the release does not offer the list") was restored by the repair: a screen
   whose operation the release does not offer shows the portal's standard not-available notice, never an empty page (ruling).
c) The new entry `lib/api/academic-setup.ts` in `intentless-writers.json`: is it true; does it carry its reason, "Ledger BM-234", the review file
   and the words "supervisor ruling 2026-12-23, owner confirms before main".
d) Migrations: `20261229202200` is this join's own; `201800`, `201900`, `202000` are byte-identical to pull request 1062's at `27cf54e7a9`.
e) Response projection on 6 routes (unprojected ceiling 3151 to 3149), 17 picker labels, 4 test stand-ins: does any stand-in make a test pass for a
   weaker reason.
f) The menu-to-saved-draft path for a grant-only teacher without typing an id is proven in two parts (portal: sidebar to entry from the list;
   backend: list, roster, draft over real routes): is each part real.

Run the specs named above and the type check of each changed package. Report `verdict` (ACCEPT or FIX), `head`, `criteria` (a to f, with file and
line), `findings` (HIGH and MEDIUM, severity and title), `not_done`. Your final message is one line starting with the verdict.

## Earlier verdict (744e86ccf6)

```json
{
 "verdict": "FIX",
 "summary": "Every pin equals what is measured on this tree and is SAFE. The release-root group adds exactly 13 ids, 11 reads and 2 writes, and nothing else. One ratchet the integration feeds is red: check-wire-contract-roundtrip (F0).",
 "blocking": [
  "HIGH F0 (merge-bar red, not a permission finding): scripts/check-wire-contract-roundtrip.mjs fails: 'new unmapped field not in baseline: enrolment_membership_ends.ended_on' (inventory unmapped 450 -> 451, baseline unchanged)."
 ],
 "release_root_ids": {
  "academic.assignment.list": "read",
  "academic.assignment.staff_choices": "read",
  "academic.calendar.list": "read",
  "academic.calendar.validation": "read",
  "academic.class_teacher.list": "read",
  "academic.cohort.list": "read",
  "academic.year.list": "read",
  "enrolment.membership.list": "read",
  "enrolment.prerequisite-policy.read": "read",
  "publication.grade.awaiting.read": "read",
  "publication.grade.draft.assessments.read": "read",
  "academic.class_teacher.assign": "WRITE (PUT class-teachers/:sectionId)",
  "academic.class_teacher.clear": "WRITE (DELETE class-teachers/:sectionId)"
 },
 "pins": {
  "G5.5 compiled 3246 -> 3258": "SAFE, measured 3258: openapi against dev gains exactly 12 operations and loses none",
  "G5.5 typed 174 -> 190": "SAFE, measured 190: 16 new catalogue rows = the 12 new routes plus exactly academic.assignment.list, academic.calendar.list, academic.calendar.validation and academic.cohort.list, which dev already mounts",
  "G3.3 catalogued tenant routes -> 138": "SAFE, measured 138; against dev the line moves from 124, not 127 (127 is the step after the three named grant lists)",
  "G3.3 SchoolCapabilityGuard 42 -> 53": "SAFE, measured 53",
  "G3.3 CapabilityIssuerAuthority 2 -> 5 and its new classification branch": "SAFE (not in the list I was given; see F1)",
  "G3.3 first-half enumeration": "SAFE: 11 rows in the school-guard list, plus 1 academic read, 1 row of a new drafter-read kind and 3 of a new capability-read kind: 16 in all",
  "G1.6 single actor": "SAFE: 16 ids added against dev, 11 of them under the BM-172 notes; all reads or one administrator's act",
  "G2.6 effectful routes +2": "SAFE: the class teacher PUT and DELETE",
  "FR-007 ids": "SAFE: 16 ids added against dev (not 2), each with the binding of its row",
  "admission matrix": "SAFE: entries 181 -> 197, requests 352 -> 384, ADMITTED/OK 149 -> 165, EXECUTION_IDENTITY_UNRESOLVED 149 -> 165, DISABLED 40 and NOT_ENABLED 14 unchanged; the 16 new operations are the 16 new catalogue rows, no existing row changed binding or requirement, and each is in its member's commit",
  "release-root group, 11 reads": "SAFE",
  "release-root group, 2 writes": "SAFE as a pin that says what is selected; both cite BP-ACADEMIC-ASSIGNMENT-001, so both selectors take them until the owner moves them or confirms",
  "G3.3 new provers": "SAFE (read): proveSchoolCapabilityRead and proveDrafterRead both drive an admitted case and refusals for sibling school, other tenant, impersonation and revocation; they pass in the first-half run.",
  "rows15-22 and rows grade writes": "SAFE: two rows added for the class teacher writes; the grade rows gain their one further read each; nothing loosened.",
  "unmapped-route baseline": "SAFE: it loses exactly the four routes dev already mounts and now catalogues.",
  "preflight table census 318 -> 320": "SAFE by reading: the two tables of the integration (cohort_section_link_versions, enrolment_membership_ends); not run."
 }
}
```
