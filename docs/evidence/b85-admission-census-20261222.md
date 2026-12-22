# B85 production-mode admission census, batch 85 operations (2026-12-22)

Verdict: DONE, with one out-of-lane step: the regeneration owner runs `node scripts/vendor-backend-jest-inputs.mjs --write`. Until then a plain run in this checkout is red (`Tests: 2 failed, 1 passed, 3 total`): tests 2 and 3 both read the vendored copy. The 3 of 3 pass was observed in a scratch copy after that write.

| Operation | Channel | Principal | Observed | Why this is correct |
| --- | --- | --- | --- | --- |
| identity.self.roles.read | BFF_SESSION | SCHOOL_LEAF | ADMITTED 200 | own-principal shell read; signed profile enables it and the session resolves the school leaf |
| identity.self.roles.read | BEARER | SCHOOL_LEAF | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | not in NATIVE_V1_OPERATION_IDS, so nativeExecutionPermitted returns false (native-execution-policy.helper.ts); INV-SEC-257 requires refusal even when a profile names BEARER |
| identity.self.password_status.read | BFF_SESSION | SCHOOL_LEAF | ADMITTED 200 | own password-change gate; signed profile enables it and the session resolves the school leaf |
| identity.self.password_status.read | BEARER | SCHOOL_LEAF | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | not in NATIVE_V1_OPERATION_IDS, so nativeExecutionPermitted returns false (native-execution-policy.helper.ts); INV-SEC-257 requires refusal even when a profile names BEARER |
| publication.policy.current.read | BFF_SESSION | SCHOOL_LEAF | ADMITTED 200 | school read of its signed publication policy; signed profile enables it (List A row 20) |
| publication.policy.current.read | BEARER | SCHOOL_LEAF | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | not in NATIVE_V1_OPERATION_IDS, so nativeExecutionPermitted returns false (native-execution-policy.helper.ts); INV-SEC-257 requires refusal even when a profile names BEARER |
| asset.stock.lot.quarantine_expired | BFF_SESSION | SCHOOL_LEAF | ADMITTED 201 | school-scope write admitted by the gate only because the synthetic profile enables every entry; not in List A |
| asset.stock.lot.quarantine_expired | BEARER | SCHOOL_LEAF | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | not in NATIVE_V1_OPERATION_IDS, so nativeExecutionPermitted returns false (native-execution-policy.helper.ts); INV-SEC-257 requires refusal even when a profile names BEARER |
| platform.tenant.restrict | BFF_SESSION | PLATFORM_OPERATOR | ADMITTED 201 | exact platform adapter admits a tenantless, school-less operator over the BFF session (List A row 2); live grant and step-up stay with the handler |
| platform.tenant.restrict | BEARER | PLATFORM_OPERATOR | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | operator adapter resolves no identity unless the channel is BFF_SESSION (first-school-platform-execution.helper.ts, channel check); INV-SEC-077 |
| platform.tenant.restriction_lift | BFF_SESSION | PLATFORM_OPERATOR | ADMITTED 201 | same exact platform adapter (List A row 2) |
| platform.tenant.restriction_lift | BEARER | PLATFORM_OPERATOR | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | operator adapter resolves no identity unless the channel is BFF_SESSION (first-school-platform-execution.helper.ts, channel check); INV-SEC-077 |
| operations.signal.journey.read | BFF_SESSION | PLATFORM_OPERATOR | ADMITTED 200 | same exact platform adapter (List A row 46) |
| operations.signal.journey.read | BEARER | PLATFORM_OPERATOR | REFUSED 503 EXECUTION_IDENTITY_UNRESOLVED | operator adapter resolves no identity unless the channel is BFF_SESSION (first-school-platform-execution.helper.ts, channel check); INV-SEC-077 |

Rows: 328 before, 342 after; 14 added, 0 removed, 0 changed. Catalogue entries: 169 before, 176 after.

## Findings

- census fixture defect, fixed: At head 67f816f949 principalFor chose PLATFORM_OPERATOR only for scope_kind CONTROL_PLANE. The three platform operations are PUBLICATION scope, so they were sent a school principal and refused with EXECUTION_IDENTITY_UNRESOLVED on BFF_SESSION. With an operator principal all three are admitted. No product refusal was classified away.
- pre-existing stale citations, not changed (would edit existing rows): In the census spec, BEARER_CLAUSE cites PLATFORM_INVARIANTS_SPEC.md:9550-9552 as INV-SEC-077 (that line is now gitleaks text; INV-SEC-077 starts at line 10078). SCHEDULED_CLAUSE :17901 (INV-AUTHZ-156 is at 18848) and CONTROL_PLANE_CLAUSE :18264 (INV-AUTHZ-160 is at 19671) are also stale. Fix: cite clause ids without line numbers, then update run.
- open item owned by the native-roles job, not verified here: docs/evidence/b85-native-roles-20261222.md reports identity.self.roles.read as called by the native app but outside the installed native set; this census confirms BEARER refuses it.
- observation, unchanged: The older PUBLICATION operator rows (identity.platform_administrator.invitation_issue, platform.tenant.activation_offers_read, platform.tenant.subscription_activate) are admitted with a SCHOOL_LEAF principal in the census. Their adapter (release-authority-execution-registry.helper.ts, platformInvitationDefinition) does not require a tenantless operator and leaves live operator authority to the handler; this census overrides route guards, so it does not prove that check.

No wrong product refusal was found. Gate admission evidence only, with synthetic signed profiles: not activation or release evidence.

Red and green lines per criterion are in `b85-admission-census-report.json`.
