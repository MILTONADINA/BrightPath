# Recorded CTO ruling: employment exit replay

Status: historical ruling recorded by the wave-4 integration task, not a new
owner signature, release approval, capability grant or admission decision.

The integration brief for `20261221-204544-codex-int-wave4-1221` explicitly
requires recording the ruling cited by `c14dff6444` for feature 16 FR-004/FR-008.
The branch's report, `docs/evidence/cloud-reports/b80-cloud7-repair-draft-889-20261218.md`,
records the task-prompt ruling as follows:

> a retried exit transition is an idempotent replay returning the stored fact; only a genuinely conflicting request is 409.

The implementation's accompanying CTO ruling dated 2026-12-18 says the exit
fence covers every access by default. Only access that feature 16 explicitly
grants a former employee through a path requiring no active employment grant
survives; the cited implementation states that no such path exists in this
build. This record does not create a former-employee or payslip access path.

Implementation boundary

- `backend/src/staff/employment-exit-fence.helper.ts` reuses this intent's stored
  exit instant. A retry must replay and re-drive the same exit, not fabricate a
  second exit or turn the same request into a conflicting request.
- A different payload or incompatible stored intent remains a conflict.
- Preflight runs inside the employment-transition transaction before the fact
  is written. A concurrent change after that preflight can still leave a
  recorded fact whose separate fence failed; that response remains an error,
  and retry replays the fact and re-drives the fence. Recording the fact alone
  must not be described as successful access revocation.
- `backend/src/staff/feature-16-exit-replay-row.spec.ts` and
  `backend/src/staff/feature-16-exit-preflight-row.spec.ts` bind these cases to
  the real trigger and scheduling code. Their execution receipts belong to
  the integration report; this document is not test or release evidence.

This record preserves, rather than expands, the cited ruling. Historical
owner-grant interpretation, portal factor removal/discard, badge scale,
cross-currency pricing and tenantless-preference acknowledgement remain
separate decisions.
