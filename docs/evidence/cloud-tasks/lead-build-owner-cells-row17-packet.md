# b86 cloud: the signing packet for register row 17, BP-ACADEMIC-SUBJECT-001 (two cells)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `d01e226abb`, NOT the base the rules file names. Deliver ONE new branch `feature/owner-cells-row17-packet-20261223`;
> push only that branch; open no pull request; merge nothing. Call no MCP tool.

## Context

Register row 17: cells `BP-GLOBAL-AC-005` (the degraded-network and durability evidence obligation) and `BP-GLOBAL-AC-006` (the school-date
evidence obligation) are PENDING; both blind reviews and their reconciliation say APPLIES; the owner answered APPLIES on 2026-11-29 (recorded as
provenance, not a signature). Until his signed receipt closes them every subject operation is refused and no subject can exist for a school.
The model is the 12-18 packet on dev: `docs/evidence/owner-cells-packet-20261218` (receipt draft, register patch,
`apply-after-owner-decision.sh`, its tests) and the item `OWNER-CELLS-1218` in `scripts/sign-owner-receipt.py` (used up).

## HARD RULES (changed since 12-18)

NO AGENT writes or edits any file under `docs/product/receipts`, the product requirement register, or a release profile. The draft and the patch
live ONLY in the packet folder; the signed receipt and the register change come into existence only inside the OWNER'S signed commit when he
runs the tool. Nothing in the packet may make a test or gate pass as if the cells were closed. Never read a key; never ask for a passphrase;
create no trusted key (a test that needs a signature uses the same method the 12-18 tests use, and you say which).

## Build, in `docs/evidence/owner-cells-packet-20261223/`

1. A receipt DRAFT for row 17's two cells, clearly marked `DRAFT, NOT SIGNED`, stating exactly what a signature attests (APPLIES for the two
   cells; it activates nothing for production; it grants no authority) and listing the evidence by file path: the server tests for both cells,
   the portal school-date test, the two review files and their reconciliation (find them from how row 16 or the level row cites its evidence),
   and ONE placeholder line for the portal degraded-network test of `SubjectVersionsPage.tsx`, which another builder is writing now: the packet
   is not complete without it; mark it `MISSING` so no tool treats it as present.
2. The exact patch the owner's signed commit would apply to the register and to the code table that mirrors the disposed cells, as a patch FILE.
3. An apply script that refuses unless the owner's signed commit is present and verifies with his allowed-signers file, as the 12-18 one does.
4. A new item in `scripts/sign-owner-receipt.py` for this receipt (show, ACCEPT, REJECT), with its tests; show and ACCEPT must refuse while the
   placeholder is unfilled.
5. The packet's own test and gate entry modelled on the 12-18 one.

Run your tests. `git diff --stat origin/dev...HEAD -- docs/product` must be empty; put that line in the report
(`docs/evidence/owner-cells-packet-20261223/report.json`). Your final message: the head and what is missing.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.
If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
PROTECTED PATHS: commit nothing under docs/product/release-profiles/ or docs/product/receipts/ (except the generated PROFILE-R2 traceability file by its script) and nothing in the requirement register.
