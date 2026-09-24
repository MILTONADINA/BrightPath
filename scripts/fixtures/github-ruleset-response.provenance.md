# GitHub ruleset REST fixture provenance

- Captured read-only: 2026-09-04
- API version: `2022-11-28`
- Source: `GET /repos/github/docs/rulesets/19633356`
- Public source URL: `https://api.github.com/repos/github/docs/rulesets/19633356`
- Sanitization: repository identity was pseudonymized to
  `brightpath/brightpath`; ruleset identity, target refs, selected rule set,
  allowed merge-method values, review count, and required checks were replaced
  with BrightPath contract values. Retained rule/parameter object shapes match
  the captured response.

The captured pull-request rule returned both
`ignore_approvals_from_contributors` and
`require_extra_approval_for_unattributed_changes`, despite their omission from
the contemporaneous public OpenAPI component. The current BrightPath live GET
may omit `ignore_approvals_from_contributors` and `dismissal_restriction` after
an explicit PUT. The verifier accepts only those two omissions: an omitted
dismissal restriction means disabled, and an omitted contributor-approval
setting is accepted only when both derived and live approval counts are zero.
If returned, both fields must have the exact disabled shape. The unattributed
approval setting remains mandatory and explicitly false.
