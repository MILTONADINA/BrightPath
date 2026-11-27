import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';

/**
 * features/feature-62 FR-019 DTOs: professional-registration PREPARATION only.
 * There is no submission, eligibility, registration or licence field, and the
 * client can never assert a verification state: verification is derived on the
 * server, and an uploaded document or placement dates never verify an item.
 */

export const REGISTRATION_EVIDENCE_SOURCES = [
  'institution_record',
  'uploaded_document',
  'placement_dates',
] as const;

export const PREPARATION_ONLY_LABEL =
  'Preparation only - this is not a registration or a licence';

export class InstitutionModelRegistrationCaseCreateDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006).' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_student_id!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Exact selected regulator reference.',
  })
  @IsString()
  @Length(1, 120)
  regulator_ref!: string;

  @ApiProperty({ pattern: '^[A-Z]{2}$', description: 'ISO 3166-1 alpha-2.' })
  @Matches(/^[A-Z]{2}$/)
  jurisdiction_code!: string;

  @ApiProperty({
    maxLength: 120,
    description: 'Exact professional route reference.',
  })
  @IsString()
  @Length(1, 120)
  route_ref!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The current case version this one supersedes (re-binding).',
  })
  @IsOptional()
  @IsUUID()
  supersedes_case_id?: string | null;
}

export class InstitutionModelRegistrationEvidenceDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  checklist_item_id!: string;

  @ApiProperty({ enum: REGISTRATION_EVIDENCE_SOURCES })
  @IsIn(REGISTRATION_EVIDENCE_SOURCES)
  evidence_source!: (typeof REGISTRATION_EVIDENCE_SOURCES)[number];

  @ApiProperty({ maxLength: 300, description: 'Typed evidence reference.' })
  @IsString()
  @Length(1, 300)
  evidence_ref!: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Correction: the current binding this one supersedes.',
  })
  @IsOptional()
  @IsUUID()
  supersedes_binding_id?: string | null;
}

export class InstitutionModelRegistrationCaseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) stable_id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty() regulator_ref!: string;
  @ApiProperty() jurisdiction_code!: string;
  @ApiProperty() route_ref!: string;
  @ApiProperty() checklist_version_ref!: string;
  @ApiProperty({ enum: ['open', 'stale'] }) state!: string;
  @ApiProperty({ nullable: true, type: String }) stale_reason!: string | null;
  @ApiProperty({ enum: [PREPARATION_ONLY_LABEL] }) label!: string;
}

export class InstitutionModelRegistrationBindingDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) checklist_item_id!: string;
  @ApiProperty({ enum: REGISTRATION_EVIDENCE_SOURCES })
  evidence_source!: string;
  @ApiProperty({
    enum: ['verified', 'pending', 'expired', 'disputed', 'unverified'],
  })
  verification_state!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes_id!: string | null;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  expires_at!: string | null;
}

export class InstitutionModelReadinessItemDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Checklist item id to bind evidence against.',
  })
  checklist_item_id!: string;

  @ApiProperty() item_key!: string;
  @ApiProperty() label!: string;
  @ApiProperty({
    enum: [
      'verified',
      'pending',
      'expired',
      'disputed',
      'unverified',
      'missing',
    ],
  })
  state!: string;
  @ApiProperty() requires_verified!: boolean;
  @ApiProperty() satisfied!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  binding_id!: string | null;
}

export class InstitutionModelReadinessDto {
  @ApiProperty({ enum: [PREPARATION_ONLY_LABEL] }) label!: string;
  @ApiProperty({ format: 'uuid' }) case_id!: string;
  @ApiProperty() case_version_no!: number;
  @ApiProperty() regulator_ref!: string;
  @ApiProperty() jurisdiction_code!: string;
  @ApiProperty() route_ref!: string;
  @ApiProperty() checklist_version_ref!: string;
  @ApiProperty({ nullable: true, type: String })
  current_checklist_version_ref!: string | null;
  @ApiProperty() stale!: boolean;
  @ApiProperty({ nullable: true, type: String }) stale_reason!: string | null;
  @ApiProperty({
    description:
      'Preparation readiness only; never eligibility or registration.',
  })
  preparation_ready!: boolean;
  @ApiProperty({ enum: [false] }) submitted_to_regulator!: false;
  @ApiProperty({ type: [InstitutionModelReadinessItemDto] })
  items!: InstitutionModelReadinessItemDto[];
}
