# Per-role journeys (local only)

`pnpm run e2e:roles` seeds the LOCAL Supabase stack and runs the 7 role suites.

`pnpm run e2e:roles:verify` runs the offline checks of this harness (unit checks,
typecheck, lint). It is a local convenience, NOT a governed gate: no `INV-`
clause covers it and neither `scripts/ci-local-gates.sh` nor `.github/workflows/`
runs it. Do not cite it as CI evidence.
