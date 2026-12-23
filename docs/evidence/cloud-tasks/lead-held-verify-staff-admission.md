# b86 cloud verdict: staff grant admission, authorization code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/staff-admission-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `188dd094b7` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-staff-admission-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staff-admission-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Base: the owner routes head `4c11adaad7` (already ACCEPT) + the LMS bindings `089d2840d3` + dev; the delta is this builder's commits on top.
Judge the MECHANISM now although the head cannot merge yet.

WHAT: the hook judged for the owner (`admitOnRoleRefusal`, asked only at `RolesGuard`'s two refusals, never for an impersonated session) now admits
a STAFF member who holds a named grant on these LMS routes, each by one capability (the id a screen asks is the same string):
`POST lms/assignments/:id/publish` (lms.assignment.publish); `.../extensions` (lms.assignment.extend); `GET .../lateness`
(lms.assignment.lateness.read); `POST .../lateness/:factId/consequence` (lms.assignment.lateness.decide); `GET lms/quizzes/:id/attempts`
(lms.quiz.attempts_read); `POST .../publish` (lms.quiz.publish); `POST lms/attempts/:id/extensions` (lms.attempt.extend); `.../reconcile`
(lms.attempt.reconcile); `POST lms/quizzes`, `PATCH :id`, `PUT :id/policies`, `POST :id/questions`, `PUT :id/questions/order` (lms.quiz.author).
These are ids the projection already published to a grant-only holder while the guards refused them. The census is imported code over the compiled
routes; a whole-application test with every global guard passes 3 of 3; `RolesGuard` specs unchanged.

KNOWN REDS, do not report as new: the admitting LMS tests are red until those lms ids are in the school capability catalogue (10 cases in three
route suites plus the whole-app one; green with local entries: add them in the working tree only, then restore); 2 learner tests (submit, create,
withdraw need the STUDENT label an identity-invited learner does not get); one G2.6 case and two push-check items inherited from the owner record.

THE BUILDER'S OWN FINDINGS, check them: the accepted LMS refusal cases had been EMPTY since 12-21 (their grants started after the frozen clock, so
each passed with no grant in force): fixed here; `089d2840d3` had 2 red acceptance assertions and a stale catalogue: fixed, the first by answering a
foreign teacher "no authority". OPEN, not fixed, rate each in `open_items`: quiz list and assignment draft creation have no capability check and
stay label-only; quiz publish answers a REPLAY before the capability check and shows draft refusal reasons to staff without the capability.

JUDGE HARDEST, each with its own line in `criteria`, with file and line: the hook, every way it can return true: only on the routes in the declared
census; only for a LIVE grant of EXACTLY that capability at the school that owns the resource (tenant AND school; another school's teacher refused
with no oracle); an ended or revoked grant refused at once; impersonation refused before the guard's own grant read; a route NOT in the census is
exactly as before. Mutants, one command each, restore: the capability match, the school match, the census membership.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
