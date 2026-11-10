# Feature 32 (BPA-RECRUITMENT) - PR notes

Scope of this branch: staff-side recruitment on the backend (requisitions, policy
versions, applications, checks, assessments, decisions, appeals, offers,
deliveries, conversion). Applicant-, guardian-, student- and payer-facing
surfaces are P3 (LB-08) and are not built here.

## Skipped (P3 / applicant-facing)

- FR-012 public intake and lost-response reconciliation for an anonymous applicant.
- The applicant capability token (O-32-1) and every applicant-credential route
  (applicant correct, withdraw, read-own-status, appeal, offer response).
- The public requisition list and the applicant form (`pages/careers/`).
- Staff record applications, corrections, withdrawals and appeals on the
  applicant's behalf instead.

## Person and payee (CTO 09:37)

No person or payee tables exist on this branch. Conversion creates exactly one
`recruitment_employment_relationships` row per accepted offer, linked to the
application (`application_id`); it creates no person, payee, role grant, session
or account (`CONVERSION_SIDE_EFFECTS`). Linking to an existing person/staff
identity (no duplicate per FR-001, never merged by name, phone or email) and
payee creation belong to feature 17/21 and payroll (feature 29).

## Spec gaps recorded (not guessed)

- Compensation vs requisition range: the spec is silent on whether an offer's
  compensation must fall inside the requisition range. No check is added.
- Retention period and applicant-rights deletion: the spec names the policy but
  gives no default. Withdrawal dates the application and stops processing; it
  deletes nothing. No retention job exists.
- File references: the separate file contract has no scan/quarantine (USABLE)
  state on this branch. The bound `RecruitmentFileContract` refuses every
  reference (fail closed) until a real contract is bound.
- Capability grants: no grant source exists (OWNER-GRANT-001). The bound
  `RecruitmentGrantSource` grants nothing, so every capability-gated recruitment
  route and conversion refuse until one is bound. The vocabulary is in
  `backend/src/common/capabilities/recruitment.capabilities.ts`; the CTO adds
  the barrel when the catalogue lands.
- An offer requires the application's own requisition to be PUBLISHED. After a
  requisition is superseded, applications made against the old version cannot
  receive an offer until the spec says how they carry over.
- A decision of `decline` does not block an offer: the spec makes the decision
  independent of offer issuance (FR-016).
- The policy `required_application_fields` (the minimum fields the completeness
  screen reads) is a school value with no default; the spec does not name where
  it lives, so it is a column of the published policy version.
