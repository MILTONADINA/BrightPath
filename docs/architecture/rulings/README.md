# Rulings

Binding CTO rulings that change or fix a contract. Each ruling is one file
here, is cited by the clause that owns it in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`, and MUST be listed in
this index. `node scripts/check-spec-traceability.mjs` fails when a ruling file
is missing from this index or when the spec cites a ruling path that does not
exist.

| Ruling | Date | Owner clause | Subject |
| --- | --- | --- | --- |
| [R-LIB1](R-LIB1.md) | 2026-10-23 | INV-VERIFY-013 | Library mutation proof wiring; r23 migration case |
| [R-LIB-R123](R-LIB-R123.md) | 2026-10-26 | INV-TENANCY-002 | Addressed library grants require grantee school membership |
