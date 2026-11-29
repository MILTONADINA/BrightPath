# reconcile.py is a manual check

`reconcile.py --check` is run by no gate. No script in `scripts/`, no section of
`scripts/ci-local-gates.sh` and no workflow calls it, and no clause of
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` owns K14 reconciliation
(`grep -n "K14"` of the spec finds no clause that names it), so a stale
reconciliation is caught only by a person.

Who runs it, and when:

- whoever edits the product requirement register, the profile, `PRODUCT_SPEC.md`,
  the owner decisions file or either subset review record runs
  `python3 docs/product/release-profiles/k14-tools/reconcile.py --check` before
  committing that edit;
- the reviewer of a PROFILE-R2 signing packet runs it again before the owner is
  asked to sign.

Wiring it into a gate needs a spec clause that does not exist yet; none is
invented here.

This note is a separate file because the tool's own bytes are pinned by digest in
section 5 of the PROFILE-R2 receipt, which a header edit would break
(`docs/evidence/r2-answer-sheet-20261129-check.py` checks that pin).
