# Spec: the row 17 owner signing packet (`BP-ACADEMIC-SUBJECT-001`)

Briefs: `lead-build-owner-cells-row17-packet.md`, then the repairs
`lead-repair-owner-cells-row17-packet-r2.md` (findings F1 to F4) and
`lead-repair-owner-cells-row17-packet-r3.md` (findings V1 and V2, AC8 to AC10;
all on branch `chore/b86-cloud-briefs-20261222`).
Nearest clause: `INV-AUTHZ-323`. Its "Applies to" names only the three 12-18
cells; widening it to row 17 is a join step (`report.json`, `owner_must_add`).

## Acceptance criteria

| Id | The packet MUST | Falsified by | Test |
| --- | --- | --- | --- |
| AC1 | hold a receipt draft marked `DRAFT, NOT SIGNED` that says what a signature attests (APPLIES for two cells; activates nothing for production; grants no authority), states what is true of admission (release-restricted runtimes need a signed manifest; elsewhere ADM-1 admits the four subject operations once the code table reads APPLIES), lists evidence files that exist, and holds one degraded-network placeholder line | a missing path, no placeholder line, an attestation that names another cell, or a text saying no operation is admitted without a signed manifest | packet test |
| AC2 | carry a patch that changes exactly register line 6 `BP_GLOBAL_AC_005` and `_006` from `PENDING` to `APPLIES` and the subject row of the locale-policy applicability table, and nothing else; the live files stay `PENDING` until the owner signs | a third cell, a third file, or an applied change without a verified signed commit | packet test |
| AC3 | refuse `show` and `ACCEPT` of item `OWNER-CELLS-ROW17` while the placeholder is unfilled, or filled with anything but an existing `*.degraded.test.tsx` of `SubjectVersionsPage` and the full id of a commit that is an ancestor of `origin/dev` and of `HEAD` and holds those exact bytes; `complete-packet.py` refuses the same and records the full id | a `show`, `ACCEPT` or completion that succeeds for a test that is not on `origin/dev`, a line without the commit, or any write on refusal | signing tool test, packet test |
| AC4 | once filled, let `ACCEPT` write one owner-signed commit holding the new receipt, the register change and the code-table change, and nothing else; let `REJECT` write the receipt only | a fourth path, an unsigned commit, or a cell changed by `REJECT` | signing tool test |
| AC5 | have an apply script that refuses before any write unless the owner's commit carries an SSH signature of the owner key over the exact bound bytes (AC11 to AC14 say where the key and the code come from), and restores its starting tree on any later stop | an apply that writes without such a commit (including a PGP-armoured commit accepted by a `gpg.program` from git config), or a half-applied tree | packet test |
| AC6 | after a valid signature, leave the dependents of the two cells rebound and the apply script's own checks green | a failing check in a full run on a scratch copy | scratch run of the apply script |
| AC7 | change no file under `docs/product` | a non-empty `git diff --stat origin/dev...HEAD -- docs/product` | diff line in `report.json` |
| AC8 | (repair V1) judge the signed commit's own tree and parents: every git call of the gate and of the apply script ignores replace refs and grafts, and the gate refuses while any `refs/replace` exists | a `VERIFIED` or an apply for a commit whose own bytes the owner did not sign as the signing commit, or any pass with a `refs/replace` ref present | packet test |
| AC9 | (repair V2) require isolated mode (`python3 -I`) and refuse an index entry marked skip-worktree or assume-unchanged; ignored bytecode or a hidden edit in the signing clone changes neither the key nor the code | any of these changing which key is accepted or which code the gate runs | packet test |
| AC10 | (same class as V1, found while repairing it) not take tree or parents from a commit-graph file | a forged commit-graph that changes what the signed commit appears to change | packet test |

## Repair r4: the trust anchor never comes from what is being verified

| Id | The gate MUST | Falsified by | Test |
| --- | --- | --- | --- |
| AC11 | read OWNER_FINGERPRINT and its own code only from a commit on origin/dev, name that commit, and run only from a clean checkout separate from the signing clone | a pass from the signing clone, a dirty or off-dev checkout | packet test (rule 1) |
| AC12 | take the signers file from the owner at run time, holding one key with the pinned fingerprint | a pass without it, with another key or with two keys | packet test (rule 2) |
| AC13 | verify the signature over the exact bytes then applied: the receipt names the patch and each target before and after; the signed commit is the clone's HEAD; the apply step uses the exported verified bytes | a pass for another state, or for commits after the signature | packet test (rule 3) |
| AC14 | refuse a stranger's key, and any branch whose history holds other gate code or another pin, restored or not; read the signing clone only through git transport, so altered objects are not believed; drop inherited GIT_* variables | W1, W2, W4 of the r3 verdict | packet test |
| AC15 | (12-18 gate) be retired: `gate` says so and refuses; `signed` reports consistency only and never prints VERIFIED | a VERIFIED line from `scripts/owner-cells-accept.py` | 12-18 packet test |

Boundary: a local `origin/dev` ref and the gate file itself can be changed by anyone who can write to the checkout the gate runs from. AC11 holds only when the owner runs it from a fresh clone of `dev` taken from GitHub (`OWNER-DECISION.md`, step 4) and checks the named commit there.

## PROVISIONAL choices

- The signed receipt is a new file,
  `docs/product/receipts/OWNER-CELLS-ACADEMIC-SUBJECT-20261223.md`, written only
  by the signing tool in the owner's signed commit.
- The owner's signed commit carries only what the brief names: the receipt, the
  register and the applicability table. Everything derived from those (digest
  pins, tests that asserted `PENDING`, the generated reconciliation, the feature
  table) is rebound afterwards by the apply script.
- `PROFILE-R2` (a draft receipt) is not edited by the apply script. Its section 5
  pins are re-bound separately; three were already stale on `dev` `d01e226abb`.
- The apply run after the signature writes these paths under `docs/product`:
  `BLUEPRINT_RECONCILIATION_TASKS.json`,
  `receipts/PROFILE-R2-PER-ID-TRACEABILITY.md` (generated, by its script), and
  under `release-profiles/`: `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`
  and `.md` (generated) and `k14-tools/reconcile.py` (a reviewed source change
  in `rebind.patch`). Safest default: a person runs that step, not an agent.
  This branch itself changes none of them.
- `REJECT` stays available while the placeholder is unfilled: it records a "no"
  and changes no cell.
- Signature anchor (repair r4, replaces F3 and F4). The fingerprint is
  `OWNER_FINGERPRINT` in `scripts/sign-adr007-amendment-4.py` as the gate
  checkout's dev commit holds it; the owner passes the allowed-signers file.
  The degraded-test commit must be on that checkout's `origin/dev`.
- Mode `signed` (run by `reconcile.py` and CI on merged history, with no signers
  file and often no `origin/dev`) is a consistency check and says it is not a gate.
- The gate decides only while the signed commit is the clone's HEAD.
