import { ApiProperty } from '@nestjs/swagger';

/**
 * The exeat_requests row a leave decision, custody review or appeal returns
 * (BP-BOARDING-LEAVE-APPROVE-001). Every column is listed so the OpenAPI schema
 * matches the wire shape the service emits.
 */
export class LeaveRequestResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) requested_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) leave_start!: Date;
  @ApiProperty({ type: String, format: 'date-time' }) leave_end!: Date;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, nullable: true }) destination!: string | null;
  @ApiProperty({ type: String, nullable: true }) guardian_contact!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) pickup_person_name!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) pickup_person_relationship!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) pickup_person_phone!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) status!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) approved_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  approved_at!: Date | null;
  @ApiProperty({ type: String, nullable: true }) rejection_reason!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  sign_out_time!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) sign_out_by!:
    string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  sign_in_time!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) sign_in_by!:
    string | null;
  @ApiProperty({ type: Boolean, nullable: true }) is_late_return!:
    boolean | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  custody_fingerprint!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  custody_reviewed_at!: Date | null;
  @ApiProperty({ type: String, nullable: true }) custody_review_reason!:
    string | null;
  @ApiProperty({ type: Number, nullable: true }) policy_version!: number | null;
  @ApiProperty({ type: String, nullable: true }) appeal_reason!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  appealed_at!: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  return_intent_id!: string | null;
  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  return_intent_digest!: string | null;
  @ApiProperty({ format: 'date-time' }) created_at!: Date;
  @ApiProperty({ format: 'date-time' }) updated_at!: Date;
}

/** One guardian link, reduced to custody facts. No ids, names or contacts. */
export class GuardianCustodyLinkDto {
  @ApiProperty() relationship!: string;
  @ApiProperty() can_pickup!: boolean;
  @ApiProperty({
    description: 'True when custody_rights is recorded; the value is not shown',
  })
  custody_rights_recorded!: boolean;
}

/**
 * Current custody snapshot for a leave request. custody_snapshot_ref is the
 * digest the approver submits with the decision (BP-BOARDING-LEAVE-APPROVE-001).
 */
export class CustodySnapshotDto {
  @ApiProperty({
    description: 'SHA-256 digest of the current custody facts',
    maxLength: 64,
  })
  custody_snapshot_ref!: string;

  @ApiProperty({ minimum: 0 }) guardian_count!: number;

  @ApiProperty({ type: [GuardianCustodyLinkDto] })
  guardian_links!: GuardianCustodyLinkDto[];
}
