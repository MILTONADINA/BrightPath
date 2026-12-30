import { ApiProperty } from '@nestjs/swagger';
import { APPEAL_RESOLUTIONS } from './appeal.dto';
import { CORRECTION_KINDS } from './correct-application.dto';
import { REVIEW_STATES } from './record-review.dto';
import {
  ADMISSIONS_LEAD_DISPOSITIONS,
  ADMISSIONS_LEAD_STATES,
} from './admissions-lead-staff.dto';
import { AdmissionsPageMetaDto } from './list-applications.query.dto';

/**
 * 2xx bodies of the admissions commands and the lead inbox (INV-CONTRACT-023).
 * Each class mirrors the exact object its service mapper returns (named on the
 * class). Prisma `Date` values serialise through `toJSON`, so every timestamp,
 * including the `@db.Date` offer deadline, is an ISO-8601 date-time string on
 * the wire. The `*.response-shape.spec.ts` of each controller proves the sets.
 */

/** `toAppealView` (admissions-appeal-helper.ts): file and resolve. */
export class AdmissionsAppealView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) decision_id!: string;
  @ApiProperty({ type: String, enum: ['PENDING', 'RESOLVED'] })
  appeal_state!: string;
  @ApiProperty({ type: String, enum: APPEAL_RESOLUTIONS, nullable: true })
  resolution!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolved_at!: string | null;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toReservationView` (admissions-capacity-helper.ts). */
export class AdmissionsCapacityReservationView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) offer_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) programme_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) period_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) capacity_version_id!: string;
  @ApiProperty({ type: 'integer' }) slot_no!: number;
  @ApiProperty({ type: String }) state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toView` (admissions-correction-helper.ts). */
export class AdmissionsCorrectionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: 'integer' }) correction_version!: number;
  @ApiProperty({ type: 'integer' }) base_version!: number;
  @ApiProperty({ type: String, enum: CORRECTION_KINDS })
  correction_kind!: string;
  @ApiProperty({ type: String }) reason!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toEvidenceRequestView` (admissions-evidence-request-view.helper.ts). */
export class AdmissionsEvidenceRequestView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String }) deadline_policy_ref!: string;
  @ApiProperty({ type: String }) delivery_state!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** One inbox row built by `AdmissionsLeadQueryService.list`. */
export class AdmissionsLeadInboxItemView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String }) channel!: string;
  @ApiProperty({ type: String }) contact_name!: string;
  @ApiProperty({ type: String }) contact_value!: string;
  @ApiProperty({ type: String, enum: ADMISSIONS_LEAD_STATES })
  lead_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) received_at!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  retention_expires_at!: string;
  @ApiProperty({
    type: String,
    enum: ADMISSIONS_LEAD_DISPOSITIONS,
    nullable: true,
  })
  latest_disposition!: string | null;
}

/** `AdmissionsLeadInboxPage`: rows plus the module's page meta. */
export class AdmissionsLeadInboxPageView {
  @ApiProperty({ type: [AdmissionsLeadInboxItemView] })
  data!: AdmissionsLeadInboxItemView[];
  @ApiProperty({ type: AdmissionsPageMetaDto }) meta!: AdmissionsPageMetaDto;
}

/** `toFollowUpView` (admissions-lead-followup-helper.ts). */
export class AdmissionsLeadFollowUpView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) lead_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: String }) channel!: string;
  @ApiProperty({ type: String, enum: ADMISSIONS_LEAD_DISPOSITIONS })
  disposition!: string;
  @ApiProperty({ type: String, format: 'uuid' }) assigned_owner_id!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, enum: ADMISSIONS_LEAD_STATES })
  lead_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toConversionView` (admissions-lead-conversion-helper.ts). */
export class AdmissionsLeadConversionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) lead_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: String, enum: ['DRAFT'] }) application_state!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toView` (admissions-offer-helper.ts). */
export class AdmissionsOfferView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) decision_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: 'integer' }) offer_version!: number;
  @ApiProperty({ type: String }) terms_version!: string;
  @ApiProperty({ type: String, format: 'date-time' }) expires_at!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    description:
      'The school-local deadline date (a `date` column) sent as its UTC-midnight instant',
  })
  local_deadline!: string;
  @ApiProperty({ type: String }) offer_state!: string;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `toView` (admissions-review.service.ts). */
export class AdmissionsReviewView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) application_id!: string;
  @ApiProperty({ type: String, enum: REVIEW_STATES }) review_state!: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Evidence and policy versions the review read',
  })
  source_versions!: Record<string, unknown>;
  @ApiProperty({ type: String }) intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
