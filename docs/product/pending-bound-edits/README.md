# Pending edits to content-bound documents

These patches carry the 2026-10-07 launch-posture wording (owner direction D3
and D6, recorded in
[`../DELIVERY_PLAN.md`](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6))
into two documents that cannot be edited directly on a feature branch.

| Patch | Target | What it changes |
| --- | --- | --- |
| [`PRODUCT_SPEC_POSTURE_2026-10-07.patch`](PRODUCT_SPEC_POSTURE_2026-10-07.patch) | `docs/product/PRODUCT_SPEC.md` | Adds a "Release posture" row and a "Draft release profile" row to the document-control table (leaving `\| Approved release profile \| None \|` byte-exact); adds the open-ladder note to section 2 and a pointer from `BP-RELEASE-ACTIVATION-001`; adds the single controlled-release exception to `BP-RELEASE-TEMPLATE-001`; updates the section 11 bullet and the `OWNER-PILOT-001` row |
| [`SHIPPING_SCOPE_POSTURE_2026-10-07.patch`](SHIPPING_SCOPE_POSTURE_2026-10-07.patch) | `docs/product/SHIPPING_SCOPE_DECISION.md` | Adds a short dated section pointing to the DELIVERY_PLAN record, and a note that order 8 may begin for the controlled cohort before order 7 |

## Why they are not applied here

Both targets are content-bound:

- `docs/architecture/BLUEPRINT_RECONCILIATION.json` binds the whole-file
  SHA-256 of `PRODUCT_SPEC.md` 1,128 times and of `SHIPPING_SCOPE_DECISION.md`
  once.
- The same `PRODUCT_SPEC.md` digest is embedded in
  `BLUEPRINT_TRACEABILITY_WORKING.json` and in the `docs/architecture/bp-trace/`
  chapter files, whose own digests the manifest also binds.
- The `SHIPPING_SCOPE_DECISION.md` digest is embedded in retained review
  evidence under `docs/architecture/blueprint-reviews/2026-09-13/`, in
  `BLUEPRINT_REQUIREMENT_DECISIONS.json` and in `PRODUCT_DEVELOPMENT_PLAN.md`
  (which the manifest binds 3,798 times). Historical review evidence must not
  be rewritten to follow a new digest.
- `scripts/masterpiece/engineering_graph.py` validates the manifest's structure
  when it projects the graph.

A direct edit therefore makes `blueprint_reconciliation.py --root . --structure`
fail (`candidates[0].acceptance_criteria[0].sha256 is stale` for the
specification, `candidates[1].architecture_decisions[1].sha256 is stale` for the
shipping-scope document) and breaks graph projection. The rebind is a governed,
batched operation, not a hand edit in a documentation lane. The census also
asks for one batched edit, and `feature/codex-graph-snapshot-20261006` already
carries other pending `PRODUCT_SPEC.md` changes.

Until the patches land, the sentences they replace are superseded by the
DELIVERY_PLAN record.

## Applying them

In the next governed rebind of the bound documents:

1. `git apply --check` each patch against the then-current target, then apply.
   Both apply cleanly to `e75af030d`.
2. Rebind the manifest and every file that embeds the old digests through the
   canonical reconciliation route, preserving historical review evidence as
   history rather than rewriting it.
3. Run, from the repository root:
   `python3 scripts/masterpiece/blueprint_reconciliation.py --root . --structure`,
   `python3 scripts/masterpiece/build_blueprint_task_catalog.py --root . --check`,
   `node scripts/check-release-authority-readiness.mjs --selftest`,
   `node scripts/check-release-authority-readiness.mjs` and
   `node scripts/check-spec-traceability.mjs`.

One side effect is intended. `check-release-authority-readiness.mjs`, which
gate `[41]` runs, requires `PRODUCT_SPEC.md` to contain the phrase "confers no
authority". The check exists only on the release-authority carrier lineage
(`e75af030d` and its descendants) and fails there. It is absent on `origin/dev`
(`cc8ea7137`) and `origin/main` (`99a57b27b`), where only the phrase is
missing. No ref has ever had the phrase in `PRODUCT_SPEC.md` (`git log --all
-S`). The patch adds it in the "Draft release profile" row, and with the patch
applied the check passes.

That satisfies the check's substring test, not necessarily its intent: the
check's message is "Product owner authority must remain explicitly pending".
The release-authority lane, which owns the check, should confirm that a
sentence about the draft profile meets that intent, or tighten the check to the
document-control row. Until it does, the patch's effect on that check is a
proposal, not a resolution.

Applying these patches approves nothing. The release profile stays a draft,
`| Approved release profile | None |` stays, and every owner decision in
[`../owner-decisions/OWNER_DECISION_QUEUE.md`](../owner-decisions/OWNER_DECISION_QUEUE.md)
stays open.
