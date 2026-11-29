import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the clinical encounter routes (INV-CONTRACT-023). Each
 * class mirrors the object its service returns; the per-controller
 * `*.response-shape.spec.ts` proves the property sets match.
 */

/** `policyResponse` plus replay (clinical-consent-policy.service.ts). */
export class ClinicalConsentPolicyVersionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String }) policy_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) published_at!: string;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}

/**
 * `clinicVisitResponse` (clinic-visits-list.helper.ts) plus replay: the whole
 * `clinic_visits` row without diagnosis, treatment and prescription, with the
 * date/time and decimal columns converted as that mapper converts them.
 */
export class ClinicalEncounterCorrectionView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) student_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: 'integer' }) version_no!: number;
  @ApiProperty({ type: String, format: 'date', nullable: true })
  visit_date!: string | null;
  @ApiProperty({ type: String, description: 'HH:MM:SS', nullable: true })
  visit_time!: string | null;
  @ApiProperty({ type: String }) complaint!: string;
  @ApiProperty({ type: Number, nullable: true }) temperature!: number | null;
  @ApiProperty({ type: String, nullable: true }) blood_pressure!: string | null;
  @ApiProperty({ type: Number, nullable: true }) weight!: number | null;
  @ApiProperty({ type: String, nullable: true }) referred_to!: string | null;
  @ApiProperty({ type: Boolean, nullable: true }) return_to_class!:
    boolean | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  attended_by!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String }) status!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deleted_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: string | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  consent_policy_version_id!: string | null;
  @ApiProperty({ type: Boolean }) replayed!: boolean;
}
