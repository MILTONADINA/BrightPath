# Canvas parity studies: clean-room roster and attestation

Status: record and template. This file names who has read the studied AGPL/GPL source, who may
implement from the studies without having read it, and the attestation each work package (WP)
carries. It is a process record under INV-STRUCT-011; it is not legal advice and it approves no
scope.

## Why separation is recorded

BrightPath copies behaviour, never expression. The defence for that claim is that the people who
write BrightPath code for a capability worked from the BrightPath requirement text, not from the
studied product's source. That is only demonstrable if the repository records who read the source,
who wrote the code, and that they are not the same person for that capability. Until a second
person exists, every WP must say so plainly rather than claim a separation it does not have.

## Roles

| Role | Definition | Exposure |
|---|---|---|
| Reader | Opened canvas-lms or canvas-android source, or produced a study from it | Exposed |
| Specifier | Wrote or edited a WP's requirement text from the studies | Exposed if they also opened the cited Canvas paths; otherwise not |
| Implementer | Writes BrightPath code, migrations, DTOs or tests for a WP | Must be unexposed for that WP's domain, or recorded as exposed with the owner's acceptance |
| Reviewer | Checks the attestation, the gate `[61]` result and the name check before merge | Any |

"Domain" means the study letter (A grading, B communication, C people, D content, E mobile,
F closed services) whose Canvas evidence the WP cites.

## Roster

| Person or agent | Role(s) | Exposure | Domains | Dates | Evidence |
|---|---|---|---|---|---|
| MILTONADINA (repository owner) | Reader, Specifier | Exposed: held both checkouts on disk; ran the agent sessions that read them | A to F | 2026-10-29 (studies), 2026-10-31 (checkout commits recorded) | PROVENANCE.md; git log of this directory |
| Agent workers for studies A to F (Claude Code / Codex sessions under the owner) | Reader | Exposed | one domain each | 2026-10-29 | PR #343 description; the studies' evidence receipts |
| Agent session that wrote PARITY_PLAN | Specifier | Exposed by inheritance (read the studies, which quote paths; did not open the checkouts, per its verification note) | A to F | 2026-10-29 | PARITY_PLAN verification note |
| Implementer | none assigned | n/a | none | | |

Consequence today: no WP in PARITY_PLAN can be implemented by an unexposed person. Until an
implementer who has not opened either checkout is named here, every WP attestation records
"implementer exposed" and the owner's dated acceptance of that, or the WP waits.

## Rules for every WP

1. The implementer works from the WP text and the BrightPath files it names. They do not open
   any `app/models/...`, `lib/...` or `libs/...` path cited as Canvas evidence, and do not open
   either checkout for that domain while the WP is in progress.
2. Before writing a migration, the implementer checks each proposed table, column, endpoint and
   state name against the studied product's public API documentation and renames any exact
   coincidence. Gate `[61]` does not check names; the attestation does.
3. Evidence receipts added or edited carry `path:line` only. Gate `[61]` refuses source
   statements, grep output and fenced source blocks.
4. If the implementer realises mid-WP that they are exposed for that domain, they stop, record it
   in the attestation, and the owner decides whether to accept the exposure or reassign.
5. The attestation below is completed and committed under
   `docs/product/canvas-parity/attestations/WP-NN.md` before the WP's pull request leaves draft.
   A reviewer who did not implement the WP signs the review line.

## Per-WP attestation template

Copy to `docs/product/canvas-parity/attestations/WP-NN.md` and fill every field. Write "none" or
"not done" rather than leaving a field blank.

```text
WP: WP-NN <title from PARITY_PLAN>
Domain(s): <study letters>
Requirement id(s) in PRODUCT_REQUIREMENT_REGISTER.csv: <id or "none yet: WP is still reconciliation input">
Acceptance criterion id(s): <id or "none yet">
Decision record: <path or "none yet">

Implementer: <name or handle>
Implementer exposure for this domain: <unexposed | exposed: <how, when>>
Owner acceptance of exposure (if exposed): <name, date, or "not accepted: WP waits">
Specifier(s): <name(s)>
Reader(s) whose study this WP cites: <from CLEAN_ROOM.md roster>

Statement by the implementer:
  During this WP I did not open canvas-lms or canvas-android source for the <domain> domain,
  nor any path cited as Canvas evidence in the studies.            [ ] true   [ ] false, see above
  I worked from: <WP text, BrightPath files, public docs listed below>
  Public documentation consulted (URLs): <list or "none">

Checkout identity at WP start (PROVENANCE.md re-anchoring):
  canvas-lms HEAD: <sha or "not checked">
  canvas-android HEAD: <sha or "not checked">
  Anchors re-verified at those commits: <list or "none">

Name check against the studied product's identifiers:
  Tables/columns/endpoints/states proposed: <list>
  Coincidences found and renamed: <list or "none">

Gate [61] (node scripts/check-third-party-source-text.mjs) on this branch: <PASS/FAIL, date>

Reviewer (not the implementer): <name or handle>
Reviewer statement: I checked the exposure record, the name check and the gate result.
Date: <YYYY-MM-DD>
```

## Changes to this record

Append roster rows and dated notes; do not rewrite earlier rows. A person moves from "unexposed"
to "exposed" by appending a row, never by editing one.
