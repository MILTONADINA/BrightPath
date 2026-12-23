# b86 cloud re-check: onboarding cursor repair (BM-154)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/onboarding-state-tenant-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `c5f9326f3a` (short form); otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-onboarding-state-tenant-r4-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-onboarding-state-tenant-r4-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The FIX
(`origin/feature/cloud-verify-onboarding-state-tenant-r3-20261222:docs/evidence/cloud-verify-onboarding-state-tenant-r3-report.json`) was a merge
blocker: a private cursor pre-check bypassed dev's refusal. Judge: a foreign, sibling or unknown cursor answers 400 "Invalid pagination cursor";
the private pre-check is gone and dev's helper is used; the tenant-scoped reads and adoption are unchanged; the once-red dev spec is green; merge
`origin/dev` into a scratch copy and run the cursor specs and onboarding specs, `[36]` `[43]` `[44]`. The admitting-case rule does not apply (CTO
ruling: this piece opens no route).

The builder report is `docs/evidence/onboarding-state-tenant-r3-report.json`. It also states: a session with no tenant that sends a cursor now gets the 400 (PROVISIONAL, feature-37): is that right; one case of the hash-pinned `onboarding-otp.service.spec.ts` (`onboarding-11` in `scripts/masterpiece/state.json`) was changed in commit `366550e5` because it asserted the removed pre-check: is the change a correction and not a weakening.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, a sign-in or
permission bypass, or anything that blocks the merge), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
