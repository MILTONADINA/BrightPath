import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the tertiary admission, equivalency, waitlist, enrolment
 * and policy-list commands (INV-CONTRACT-023). Each class mirrors the exact
 * object its service returns (see the mapper named on each class); the
 * per-controller `*.response-shape.spec.ts` proves the property sets match.
 */

/** `caseView` (tertiary-case.helper.ts): the case as returned to staff. */
export class TertiaryAdmissionCaseCoreView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offering_id!: string;
  @ApiProperty({ type: String }) applicant_ref!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: String }) evidence_status!: string;
}

/** `TertiaryAdmissionService.submit`: the case plus the replay flag. */
export class TertiaryAdmissionCaseCommandView extends TertiaryAdmissionCaseCoreView {
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `reviewerPacketEvidence`: one evidence item, allowlisted fields only. */
export class TertiaryPacketEvidenceView {
  @ApiProperty({ type: String }) evidence_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String }) sha256!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Only the reviewer-allowlisted evidence fields',
  })
  fields!: Record<string, unknown>;
}

/** `TertiaryAdmissionService.packet`: the reviewer packet. */
export class TertiaryReviewerPacketView extends TertiaryAdmissionCaseCoreView {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  criteria_version_id!: string | null;

  @ApiProperty({ type: Boolean }) reviewer_conflicted!: boolean;

  @ApiProperty({
    type: [TertiaryPacketEvidenceView],
    description: 'Empty when the reviewer is conflicted',
  })
  evidence!: TertiaryPacketEvidenceView[];
}

/** `decisionView` (tertiary-admission-decision.service.ts) plus replay. */
export class TertiaryAdmissionDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: 'integer' }) base_version!: number;
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: String }) notice_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_until!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  offer_expires_at!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryOfferResponseService.respond`. */
export class TertiaryOfferResponseRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) decision_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: String }) response!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryEquivalencyService.decide`. */
export class TertiaryEquivalencyDecisionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) outcome!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryWaitlistService.join`. */
export class TertiaryWaitlistJoinView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: 'integer' }) priority_rank!: number;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `offerView` (tertiary-waitlist-release.service.ts). */
export class TertiaryWaitlistReleasedOfferView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) release_ref!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
}

/** `TertiaryWaitlistReleaseService.release`. */
export class TertiaryWaitlistReleaseView {
  @ApiProperty({
    type: Boolean,
    description: 'False when the place already had a current offer',
  })
  issued!: boolean;

  @ApiProperty({ type: Boolean }) replayed!: boolean;

  @ApiProperty({ type: TertiaryWaitlistReleasedOfferView })
  offer!: TertiaryWaitlistReleasedOfferView;
}

/** `view` (tertiary-waitlist-response.service.ts). */
export class TertiaryWaitlistResponseView {
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `TertiaryEnrolmentService.enrol`. */
export class TertiaryEnrolmentView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) case_id!: string;
  @ApiProperty({ type: String }) learner_ref!: string;
  @ApiProperty({ type: String }) state!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Null while the admission number format policy is pending',
  })
  admission_number!: string | null;

  @ApiProperty({ type: Boolean }) identifier_pending!: boolean;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** `view` (tertiary-identifier.service.ts). */
export class TertiaryAdmissionIdentifierView {
  @ApiProperty({ type: String, format: 'uuid' }) enrolment_id!: string;
  @ApiProperty({ type: String }) format_version!: string;
  @ApiProperty({ type: String }) admission_number!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/** One `POLICY_SELECT` row of `TertiaryPolicyService.list`. */
export class TertiaryPolicyVersionItemView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) policy_kind!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: 'object', additionalProperties: true })
  body!: Record<string, unknown>;
}

/** `keysetPage` (tertiary-db.helper.ts) over policy versions. */
export class TertiaryPolicyPageView {
  @ApiProperty({ type: [TertiaryPolicyVersionItemView] })
  data!: TertiaryPolicyVersionItemView[];

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Pass as `after` for the next page; null on the last page',
  })
  next_cursor!: string | null;
}

/** `CertificateVerification` (tertiary-certificate-verification.service.ts). */
export class TertiaryCertificateVerificationView {
  @ApiProperty({
    type: String,
    enum: [
      'valid',
      'superseded',
      'revoked',
      'issuer_revoked',
      'invalid',
      'unavailable',
      'not_found',
    ],
  })
  result!: string;

  @ApiProperty({ type: String, nullable: true }) issuer_ref!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Award date stated by the certificate content',
  })
  award_date!: string | null;

  @ApiProperty({ type: 'integer', nullable: true })
  award_version!: number | null;
}
