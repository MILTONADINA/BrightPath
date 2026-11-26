# P2 runtime: CTO decisions (2026-11-25)

These are technical decisions. They are recorded outside ADR-007, so its bytes (the TRUST-R2 digest) stay unchanged. Each one applies only where the source pass (`docs/audit/P2_OPEN_SOURCE_PASS_20261125.md`) found that it adds or removes no operation and changes no principal. Writing any of them into ADR-007 needs a fresh owner acceptance of the ADR bytes.

| Id | Decision | Basis |
| --- | --- | --- |
| OPEN-1 | The signed profile set, the build allowlist and the gate use the binding form `backend:<METHOD> <path>`, derived as `executionOperationId(entry.binding)` from enabled typed entries. The typed `catalogue_operation_id` stays the node's metadata key. Admission refuses a typed node that declares more than one binding until a declared-alias rule exists. | INV-AUTHZ-043 (PLATFORM_INVARIANTS_SPEC:4173-4174); ADR-007:108 probe ids; LB-06-F15 (OWNER_DECISIONS_2026-10-07:1261); one binding per entry today (`release-catalogue.entries.ts:217`) |
| OPEN-2 | Each catalogue entry maps to exactly ONE requirement row. A row MAY have several entries when its atomic effect spans several routes (for example draft and publish, or create and supersede, as the finance rows already do). Each of those entries names the same row. An entry may never serve two rows. (Corrected 2026-11-25 22:25 CST: the first wording, "one catalogue entry per requirement row", was read as one route per row.) | ADR-007:482-483 "maps each ID to an atomic product requirement and acceptance set"; source pass OPEN-2; existing finance rows 36-40 |
| OPEN-10 | The feature-39 guard and the finance guard are deny-only under ADR-007. Implemented in PR #748. | INV-AUTHZ-028 (PLATFORM_INVARIANTS_SPEC:3853-3859) |
