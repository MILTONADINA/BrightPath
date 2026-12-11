# Feature 16 employment gaps, cloud pass (2026-12-11)

Branch `feature/cloud-employment-gaps` off dev `53729fe36`, draft PR #889. No
migration, no hosted database, no role grant.

## Rows

| Row                      | Commit      | Test                                                    | Result                                                                                                                                                         |
| ------------------------ | ----------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 16 FR-008 exit custody   | `adb2a063a` | `backend/src/staff/feature-16-exit-fence-row.spec.ts`   | Fixed: a recorded exit transition now drives the offboarding fence (today or earlier fences now; a future date is scheduled). Still NOT_PROVEN, see below.     |
| 16 FR-008 payslip access | this commit | `backend/src/staff/feature-16-exit-payslip-row.spec.ts` | NOT_PROVEN, not fixed (see "Stopped").                                                                                                                         |
| 16 FR-004 contract end   | `c7ead4f13` | `backend/src/staff/feature-16-contract-end-row.spec.ts` | Fixed: a renewal or open-ended current version of the bound employment terms refuses the contract end. Dispute and required notice still have no bound record. |
| 16 FR-007 dismissal      | none        | none                                                    | Delegated decision recorded below; code left for the orchestrator's next batch.                                                                                |
| 16 FR-002 appeal reasons | none        | none                                                    | Delegated decision recorded below; code left for the orchestrator's next batch.                                                                                |

## Delegated decisions (not owner-signed)

Recorded on the coordinator's word at 08:03 UTC, Dec 11 2026, under Milton's
delegation of product calls. These are delegated decisions, not owner
signatures, and no signature or owner approval is claimed here.

1. FR-007 dismissal: a dismissal ends employment only once the appeal window
   closes with no appeal, or the appeal is resolved upholding it; never at the
   moment of the decision. The exit-type migration
   (`employment_transitions.transition_type` CHECK in `20261110124003`) belongs
   to the orchestrator's next batch on the Mac.
2. FR-002 appeal resolution: the reasons and the employee's response are
   required when an appeal is resolved. The resolve DTO change regenerates
   OpenAPI, the TypeScript and Dart clients and needs portal changes, so it
   belongs to the orchestrator's next batch.

## Stopped: payslip access after the fence (FR-008)

What the test shows:

- The payslip route (`payroll.payslip.controller.ts`) is authorized by
  `PayrollCapabilityGuard`, which reads a capability grant source and never a
  role label. Removing `user_roles` therefore does not by itself remove payslip
  access.
- Production binds `DenyAllPayrollGrantSource` (`staff.module.ts`), so no one,
  leaver or not, can read a payslip today.
- When the fence removes a leaver's last grant in any tenant, `fenceStaffExit`
  archives the profile and bans the identity for about 100 years
  (`staff-offboarding.helper.ts`, `globallyDisabled`). The leaver then cannot
  sign in to read a payslip even once a grant source exists.

Why not fixed here: the only fix without a role grant or migration is to stop
archiving and banning a leaver with no remaining grant. That weakens leaver
containment (an identity with no roles could still reach any authenticated-only
route), contradicts existing tests that assert the ban, and gives no payslip
access today because the grant source denies all. It needs a security decision
on how a leaver keeps payslip-only access (for example a payslip grant source
that a banned identity can use through another channel) before any code changes.

Decision, 2026-12-11 08:07 UTC (delegated product/security decision by the
coordinator, not owner-signed): leaver containment wins. The archive and
identity ban stay; no sign-in path is opened for leavers. Payslip access after
exit goes to the next batch as a separate design that does not reopen sign-in
(for example payslips delivered at exit, or a one-time export). The row stays
NOT_PROVEN and `feature-16-exit-payslip-row.spec.ts` is the proof of the gap.

Revert checks on `feature-16-exit-payslip-row.spec.ts` (each mutation: 1 failed;
restore: 1 passed):

- guard refuses a principal with no roles even when the capability is held;
- the identity ban is skipped;
- the identity is disabled even when a grant remains in another tenant.

## Commands (from `backend/`)

- `npx jest src/staff/feature-16-exit-fence-row.spec.ts` →
  `Tests: 2 passed, 2 total`
- `npx jest src/staff/feature-16-contract-end-row.spec.ts` →
  `Tests: 2 passed, 2 total`
- `npx jest src/staff/feature-16-exit-payslip-row.spec.ts` →
  `Tests: 1 passed, 1 total`

## Not done

- GitHub Actions jobs on #889 were not started (the account's Actions billing
  limit). Vercel previews fail on the daily deploy cap and the Hobby cron limit.
  Neither is caused by this change.
- No Docker or Postgres run; the conformance manifest needs CI receipts from the
  Mac.
