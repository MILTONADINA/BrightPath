# b0101 locale-variants-finish: Locale policy, finished with unsigned cells left open (J126 J127 J128 J050)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/cloud-b0101-locale-variants, then merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-locale-variants-finish`. Report `docs/evidence/cloud-reports/b0101-locale-variants-finish-report.json`.
> No question is open. Where the specification is silent, refuse by default and write PROVISIONAL.

## First: the cells
The base sets every applicability cell of BP-JURISDICTION-PROFILE-PUBLISH-001 and BP-PRIVACY-LEGAL-HOLD-001 to APPLIES (`BUILDER_SET_UNSIGNED_ALL_APPLIES` in backend/src/locale-policy/locale-policy-operations.catalogue.ts). Only the owner's signature may do that.
1. Remove that constant. Both ids get every cell PENDING (`cells([])`), and feature-24-locale-policy.md says PENDING, unsigned.
2. In every runtime the seven jurisdiction and hold operations are refused while a cell is PENDING: a test over HTTP through the real guard chain proves it for a person who holds the duty or the nomination.
3. Put back every existing assertion that the base changed to let these operations through (ADM-1, the FR-008 spec and its repo-contract). The whole way of the routes stays proven in tests that supply signed cells as a fixture, never by changing the table.
4. The screens say that the function is not available yet when the server refuses for this reason.

## Then: what the base's report lists as missing
Portal tests for the variant form's intent id, the hidden older draft, and the walk from the menu to each screen for a person with only the grant, duty or nomination; intent-id tests for lift and publish; catalogue rows (deny_only, on no release list) for the new operations; J050 as its report describes.

## Acceptance
AC1: no cell of the two ids is APPLIES, and the refusal test of point 2 is green. AC2: J126 is complete from menu to record. AC3: J127, J128 and J050 are complete apart from the owner's signature, and the report says which cells wait for it.
