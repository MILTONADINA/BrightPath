# b86 cloud re-check: bindings 1, communication, the repair of the recipient school boundary (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-1-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `7ebdc25f92`
> (short form); otherwise stop and report. It is a fast-forward of `47f30ce7ce`, on which the verdict was FIX
> (`git show origin/feature/cloud-verify-bindings-communication-20261222:docs/evidence/cloud-verify-bindings-communication-report.json`).
> Deliver ONE new branch `feature/cloud-verify-bindings-communication-r2-20261222` cut from the new head, holding ONLY
> `docs/evidence/cloud-verify-bindings-communication-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. The repair's rule: everyone a send reaches must be a student, staff member or
guardian of the school the grant was asked for; one recipient outside it, or unknown, refuses the WHOLE send and nothing is written;
enforced in the two send guards through `communication-school-reach.helper.ts`. The builder lists seven routes `communication.message.send`
opens, with the predicate of each: `POST /communication/messages`; `PATCH /communication/messages/:id`; `POST /communications/:id/send`;
`POST /communications/email`; `POST /communication/messages/parent-to-school`; `POST /notifications`; `POST /sms/send` (refuses all).

Each with its own line in `criteria`, with file and line:
1. The original finding is closed on the real route (sibling-school recipients got 201/200 before).
2. The refusal does not reveal which recipient was outside or whether an id exists.
3. Each of the seven routes: repeat the sibling-school case.
4. Residual A: a draft recipient attached between the guard and the claim relies on the attach route's own school scope: read the attach
   route's query: is that scope real, and is there a window where a recipient of another school is attached after the guard ran?
5. Residual B: "a person with no student, staff or guardian record at the school is unreachable": the spec's rule, or an over-refusal that
   breaks a legitimate send (for example a tenant-level staff member)? Say which, with the spec line, in `unreachable_ruling`.
6. Broadcast, announcements and HOD stay without a holder: nothing there was opened.
7. Five removed checks went red in the builder's run: remove two yourself, one command each, then restore.

The id must be listed in the catalogue for the admit: add that one id in the working tree only if the head lacks it, then restore. Report
`verdict` (ACCEPT or FIX), `head`, `criteria`, `unreachable_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
