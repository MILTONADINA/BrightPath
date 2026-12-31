import { ApiProperty } from '@nestjs/swagger';

/**
 * 2xx bodies of the enrolment-create commands (INV-CONTRACT-023). Each class
 * mirrors its mapper exactly; the mappers already convert dates to strings
 * (`effective_from` is the `date` column sliced to YYYY-MM-DD, timestamps are
 * `toISOString()`). Proved by the controllers' `*.response-shape.spec.ts`.
 */

/** `membershipView` (enrolment-create-helper.ts). */
export class EnrolmentMembershipView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) cohort_version_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) calendar_version_id!: string;
  @ApiProperty({ type: String, format: 'date' }) effective_from!: string;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'uuid' })
  prerequisite_record_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `policyView` (enrolment-policy-helper.ts). */
export class EnrolmentPolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, enum: ['draft', 'published', 'superseded'] })
  status!: string;
  @ApiProperty({ type: [String] }) prerequisite_kinds!: string[];
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `recordView` (enrolment-prerequisite.service.ts). */
export class EnrolmentPrerequisiteRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String }) prerequisite_kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) authorized_at!: string;
  @ApiProperty({ type: Boolean }) consumed!: boolean;
}

/** GET /enrolment-prerequisite-policies/published: `policy` is null until one is published. */
export class PublishedEnrolmentPolicyView {
  @ApiProperty({ type: EnrolmentPolicyVersionView, nullable: true })
  policy!: EnrolmentPolicyVersionView | null;
}

/** One row of `GET /enrolment-memberships`; a removed learner has no name. */
export class EnrolmentMembershipListItem {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) learner_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) cohort_version_id!: string;
  @ApiProperty({ type: String, nullable: true }) first_name!: string | null;
  @ApiProperty({ type: String, nullable: true }) last_name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  admission_number!: string | null;
  @ApiProperty({ type: String, format: 'date' }) effective_from!: string;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  ended_on!: string | null;
}

export class EnrolmentMembershipPageMeta {
  @ApiProperty({ type: 'integer' }) limit!: number;
  @ApiProperty({ type: Boolean }) hasMore!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  nextCursor!: string | null;
}

export class EnrolmentMembershipPageView {
  @ApiProperty({ type: [EnrolmentMembershipListItem] })
  data!: EnrolmentMembershipListItem[];
  @ApiProperty({ type: EnrolmentMembershipPageMeta })
  meta!: EnrolmentMembershipPageMeta;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
