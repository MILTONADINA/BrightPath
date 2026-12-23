# Spec: the row 17 owner signing packet (`BP-ACADEMIC-SUBJECT-001`)

Brief: `lead-build-owner-cells-row17-packet.md` (branch `chore/b86-cloud-briefs-20261222`).
Nearest clause: `INV-AUTHZ-323`. Its "Applies to" names only the three 12-18
cells; widening it to row 17 is a join step (`report.json`, `owner_must_add`).

## Acceptance criteria

| Id | The packet MUST | Falsified by | Test |
| --- | --- | --- | --- |
| AC1 | hold a receipt draft marked `DRAFT, NOT SIGNED` that says what a signature attests (APPLIES for two cells; activates nothing for production; grants no authority), lists evidence files that exist, and holds one degraded-network placeholder line | a missing path, no placeholder line, or an attestation that names another cell | packet test |
| AC2 | carry a patch that changes exactly register line 6 `BP_GLOBAL_AC_005` and `_006` from `PENDING` to `APPLIES` and the subject row of the locale-policy applicability table, and nothing else; the live files stay `PENDING` until the owner signs | a third cell, a third file, or an applied change without a verified signed commit | packet test |
| AC3 | refuse `show` and `ACCEPT` of item `OWNER-CELLS-ROW17` while the placeholder is unfilled, or filled with anything but an existing `*.degraded.test.tsx` of `SubjectVersionsPage` | a `show` or `ACCEPT` that succeeds, or any write | signing tool test |
| AC4 | once filled, let `ACCEPT` write one owner-signed commit holding the new receipt, the register change and the code-table change, and nothing else; let `REJECT` write the receipt only | a fourth path, an unsigned commit, or a cell changed by `REJECT` | signing tool test |
| AC5 | have an apply script that refuses before any write unless the owner's signed commit verifies against the allowed-signers file and the exact bound bytes, and that restores its starting tree on any later stop | an apply that writes without a verified commit, or leaves a half-applied tree | packet test |
| AC6 | after a valid signature, leave the dependents of the two cells rebound and the apply script's own checks green | a failing check in a full run on a scratch copy | scratch run of the apply script |
| AC7 | change no file under `docs/product` | a non-empty `git diff --stat origin/dev...HEAD -- docs/product` | diff line in `report.json` |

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
