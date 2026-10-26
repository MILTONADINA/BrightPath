# Per-role journeys (local only)

`pnpm run e2e:roles` runs `e2e:roles:verify` first, then seeds the LOCAL Supabase
stack and runs the role suites: 8 spec files, one per role (`owner.spec.ts`,
`admin.spec.ts`, `principal.spec.ts`, `finance.spec.ts`, `teacher.spec.ts`,
`parent.spec.ts`, `student.spec.ts`) plus `writes.spec.ts` (the write paths).

`pnpm run e2e:roles:verify` runs the offline checks of this harness (unit checks,
typecheck, lint). It is a local convenience, NOT a governed gate: no `INV-`
clause covers it and neither `scripts/ci-local-gates.sh` nor `.github/workflows/`
runs it. Do not cite it as CI evidence.
