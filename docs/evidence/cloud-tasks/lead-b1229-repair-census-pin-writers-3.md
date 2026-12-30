# b1229 cloud repair: census pin writers, --expect and the clause wording (CTO ruling)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `fix/census-pin-writers-20261229` (head `1148f62128`): no new branch; push only that branch; no amend, rebase or
> force; no pull request. Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line; if dev's
> counts moved, run the writer's `--write` for the moved pins by name, once.

SMALL, tests first, nothing else:
1. Ruling: no spec or clause names a direction, so EVERY pin is named-only: the writer refuses to move a pin unless it is called with that pin's
   name (compiledBindings, typedCatalogueBindings, cataloguedTenantRoutes, deciderCounts.*). The INV-VERIFY-240 clause says exactly that.
2. An optional `--expect <pin>=<n>` (repeatable): with it, `--write` moves the named pin only if the value it MEASURES equals n, and otherwise
   exits non-zero naming measured and expected and leaves the file untouched. Cover both cases in the node test (equal: writes; unequal: refuses,
   file unchanged), and update the gate's node-test floor to the new measured count (a floor only rises).
Run the two census specs, the writer's test, `--check`, `[36]` `[43]` `[44]`, the clause checks of the second brief and the "Detector self-tests"
step of `.github/workflows/gate-integrity.yml`. Append to `docs/evidence/cloud-reports/b1229-census-pin-writers-report.json`. Your final message is
one line starting with DONE or PARTIAL.
