# Hosted operational access: owner-run only

Authority: the bounded owner task dated 2026-12-18 and INV-SEC-270.
A read-only request still touches the hosted project. Agents never perform
these owner steps, including when the environment contains an opt-in.

The PreToolUse hook rejects executed advisor commands and the named hosted
Supabase CLI forms, using the existing executable/argument parser. Echo/printf
strings and heredoc documentation remain inert. This is a static safety rail,
not a complete shell interpreter or a sandbox for arbitrary code.

The advisor requires BP_ALLOW_HOSTED_ADVISOR=owner and refuses with exit 2
before spawning the CLI otherwise. Findings still exit 1. Only the hosted
schema-validation workflow explicitly opts in using its own token. The local
ci-local-gates.sh did not call the live advisor, and still does not; its new
27-case suite uses only CLI/transport stubs. There is no dry-run advisor mode.

Other operational scripts use BP_ALLOW_HOSTED_PROJECT=owner. Unknown and
non-loopback targets require that opt-in; local HTTP(S) loopback remains usable.
Python sprint probes have fixed hosted destinations and always require opt-in.
These flags are acknowledgement by a human operator, not agent authorization.

## Sweep

Search scope: scripts/, .github/scripts/ (absent), deploy/. Search terms:
--linked, --project-ref, api.supabase.com, .supabase.co, Vercel CLI invocations,
api.vercel.com; also inspect hosted Vercel application URLs and transitive
callers. No actual project or CLI request is needed for this inventory.

Other hosted-reaching entrypoints: 13, of which 11 newly guarded and 2 already
protected. The advisor is separate from this count.

| Script | Caller / accidental agent path | Disposition |
| --- | --- | --- |
| scripts/extract-cert-pin.sh | Flutter security comments/tests; manual TLS inspection; defaults hosted | New owner guard before openssl |
| scripts/setup-monitoring.sh | docs/deployment/MONITORING.md, STACK_GAPS, observability findings; manual setup | New owner guard before monitor creation; indirect hosted checks |
| scripts/security-audit.sh | Standalone manual audit; defaults hosted | New owner guard before audit/report writes |
| scripts/verify-deployment.sh | DOMAIN_SETUP, CTO_QUALITY_STATE, historical LAUNCH_RUNBOOK; manual verify | New owner guard before curl |
| scripts/run-load-tests.sh | k6/README, load-testing-guide, E2E_SMOKE_TEST; configured remote API or provider | New owner guard checks both BASE_URL and SUPABASE_URL |
| scripts/security/api-probe.sh | run-all-security-tests.sh and SECURITY_TEST_REPORT; configured URL | New owner guard before curl |
| scripts/security/header-audit.sh | run-all-security-tests.sh and SECURITY_TEST_REPORT; configured URL | New owner guard before curl |
| scripts/security/run-all-security-tests.sh | Standalone security runner; reachability curl precedes children | New owner guard checks API_URL and APP_URL before any probe |
| scripts/sprint2_test.py | Historical owner-decision references; standalone fixed hosted target | New owner refusal before credentials/curl |
| scripts/sprint4_test.py | Historical owner-decision references; standalone fixed hosted target | New owner refusal before credentials/curl |
| scripts/verify-vercel-deployment.mjs | DEPLOYMENT_GUIDE; standalone default hosted verification | New owner guard at CLI entry; imported pure verification retains injected-fetch tests |
| scripts/verify_rpc.mjs | Standalone diagnostic; supabase-target-guard tests | Existing assertLocalSupabaseTarget; hosted requires explicit opt-in and known production is unconditionally forbidden |
| scripts/setup_admin_dashboard.mjs | Standalone operational helper; operational-supabase-errors tests | Existing assertLocalSupabaseTarget, same unconditional known-production refusal |

The new helper scripts/hosted-project-owner-guard.mjs performs no network call.
No actual Vercel CLI or provider management API caller was found in this scope.
Matching test files use fixture strings, source assertions or transport stubs,
not live providers. Validators and generators (generate-operation-catalogue,
build-provenance, generate-portal-vercel-config, check-portal-csp,
validate-deployment-checklist, validate-vercel-deployment-url) inspect local
files, configuration or URL text. check-openapi-freshness supplies fixture URLs
to an offline export, not a remote fetch. prove-portal-same-origin starts a
local server; secret-canary-scan uses loopback build inputs. check-environment
prints dashboard guidance; build-android-release embeds supplied configuration,
not a provider call. These remain unchanged. deploy/selfhost/lib-db.sh reaches
its selected local database via docker exec and mentions hosted URLs only to
reject them; its regression test is a fixture, not a hosted client.

## Lessons

| Anomaly | Instance fix | Tool cause | Class check | Proof |
| --- | --- | --- | --- | --- |
| Read-only advisor was mistaken for offline verification | Explicit owner opt-in and hook deny | Linked CLI execution was implicit in check-supabase-advisor.mjs | Refuse before spawn; exact CLI argv/cwd asserted using a stub | New regression suite plus removed-guard mutation |
| macOS /var and /private/var alias made cwd assertion fail | Compare realpathSync of fixture directory | Spawn cwd is canonicalized by the OS | Exact argv and canonical cwd comparison, not a weakened assertion | Restored suite passes |
| Transitive security runner curls before invoking guarded children | Guard the parent before reachability checks | run-all-security-tests.sh preflight bypassed child boundaries | Parent invocation with hosted URL exits 2 | New consumer refusal test |
| Raising the hook count invalidated a wiring pin | Raise the reviewed pin from 185 to 275 | scripts/r122-verification-wiring.test.mjs independently pins the gate floor | Complete wiring suite retains the exact raised floor assertion | 58-case restored wiring suite |

Remaining local verification limitation: scripts/masterpiece/run-round.test.mjs
did not complete within the foreground runner's 600-second limit, both with
node --test and direct node execution. No passing result is claimed for it.
The generated .codex/hooks/guard-dangerous-bash.mjs mirror is outside this
worker's allowed edit lanes; the owner must regenerate that projection before
claiming the same hook protection for Codex. The committed canonical hook is
the .claude/hooks source requested by this task.

Local evidence does not establish release readiness or authorization to run a
hosted step. Restore previous script/hook versions only through a reviewed
change; do not remove an opt-in to work around an agent refusal.
