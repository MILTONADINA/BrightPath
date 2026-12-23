# b86 cloud verdict: BINDINGS 1, communication grant source on the shared reader (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-1-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `47f30ce7ce`
> (short form); otherwise stop and report. It is stacked on the reader `1f8c47a031` (`origin/feature/shared-capability-grant-reader-20261223`).
> Deliver ONE new branch `feature/cloud-verify-bindings-communication-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-bindings-communication-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Judge the non-generated diff `git diff 1f8c47a031...47f30ce7ce`. It rebinds
the communication grant source in five modules to the shared reader; only `communication.message.send` can admit; its route test drives
PATCH message through `CommunicationModule` with 8 cases (admit, six refusals, impersonated).

By design the admit depends on the catalogue carrying the id. It ships empty on the reader; the filled catalogue is on
`origin/feature/school-capability-grants-20261223 @ 6253959435`. Prove the admit with THAT ONE id added in
`backend/src/auth/role-grants/school-capability.catalogue.ts` in the working tree only, then restore (`git status --porcelain` empty
before you write the report). Never commit that edit.

Each with its own line in `criteria`, with file and line:
1. The school passed is the message's or the path's school, never a body field.
2. With `organizationId` null the source refuses.
3. Refused: sibling school, other tenant, ended grant, revoked grant, no grant, an administrator without a named grant, an impersonated session.
4. The callers that pass no school (moderation view and triage) and the MFA REQUIRED ones (dispatch, emergency) still refuse, and can
   never be turned into an admit by a swallowed step-up exception.
5. Nothing else in the five modules changed behaviour.
6. The FR-024 module assertions that now expect the stored source are a true update, not a weakening.

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or
school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
