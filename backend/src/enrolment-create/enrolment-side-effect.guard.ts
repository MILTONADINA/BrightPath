import { UnprocessableEntityException } from '@nestjs/common';

/**
 * FR-022 (BP-ENROLMENT-CREATE-001): enrolment creates exactly one membership and
 * consumes exactly one prerequisite. It MUST emit no guardian or payer grant, no
 * invoice, no transport/boarding/activity placement, no school email and no
 * marketing consent, and a submitted application with an opaque score MUST NOT be
 * converted into an enrolment without the separate human decision, offer and
 * capacity/acceptance transitions.
 *
 * The constants below are the single declared write surface of the enrolment
 * transaction and the effect classes it must never touch. The FR-022 spec drives
 * the real service through a recording transaction and fails if any write lands
 * outside ENROLMENT_WRITE_SURFACE or on a forbidden delegate.
 */

/** Every (delegate, method) the enrolment create transaction may write. */
export const ENROLMENT_WRITE_SURFACE: ReadonlyArray<
  readonly [delegate: string, method: string]
> = Object.freeze([
  ['enrolment_memberships', 'create'],
  ['enrolment_prerequisite_records', 'updateMany'],
] as const);

/**
 * Effect classes enrolment must never emit, with the Prisma delegates that would
 * carry them. The list is the reviewer-visible statement of FR-022; a delegate
 * named here is never in ENROLMENT_WRITE_SURFACE.
 */
export const ENROLMENT_FORBIDDEN_EFFECTS: Readonly<
  Record<string, readonly string[]>
> = Object.freeze({
  guardian_grant: ['student_guardians', 'parent_students', 'guardian_links'],
  payer_grant: ['payer_links', 'student_payers'],
  invoice: ['invoices', 'invoice_items', 'fee_assignments', 'student_fees'],
  transport_placement: ['transport_assignments', 'student_transport'],
  boarding_placement: ['hostel_allocations', 'bed_assignments'],
  activity_placement: ['activity_enrollments', 'club_memberships'],
  school_email: ['school_email_accounts', 'email_outbox', 'notifications'],
  marketing_consent: ['marketing_consents', 'consent_records'],
  role_grant: ['user_roles'],
});

/**
 * Prerequisite kinds that describe an undecided application rather than a
 * deliberate human decision. A school policy may name any kind it likes, so a
 * kind matching this pattern is refused at enrolment time even when the policy
 * lists it: SUBMITTED_APPLICATION, APPLICATION_SCORE, ADMISSION_SCORE_PASS,
 * PENDING_REVIEW, WAITLISTED and the like can never be a basis for enrolment.
 */
const UNDECIDED_APPLICATION_KIND =
  /(^|_)(SUBMITTED|SUBMISSION|SCORE|SCORED|RANK|RANKED|PENDING|APPLIED|WAITLIST|WAITLISTED|INQUIRY|SHORTLISTED)(_|$)/;

export function isUndecidedApplicationKind(kind: string): boolean {
  return UNDECIDED_APPLICATION_KIND.test(kind);
}

/** Typed refusal: the separate decision, offer and acceptance transitions are required. */
export function applicationDecisionRequired(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'ENROLMENT_APPLICATION_DECISION_REQUIRED',
    message:
      'A submitted or scored application cannot be enrolled directly. Record the human decision, the offer and its acceptance first.',
  });
}

/** Refuse a prerequisite that is an undecided application (FR-022). */
export function assertPrerequisiteIsDecision(kind: string): void {
  if (isUndecidedApplicationKind(kind)) throw applicationDecisionRequired();
}
