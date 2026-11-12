import {
  ApiProperty,
  ApiPropertyOptional,
  getSchemaPath,
} from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - engagement lifecycle and family-dispatched
 * accept/complete request contracts (FR-001, FR-003, FR-007, US-44.1).
 *
 * The accept and complete routes serve two families. The route-level DTOs
 * below list the union of the fields either family may send so the global
 * whitelist pipe (forbidNonWhitelisted) still refuses every other key (amount,
 * tax, receipt, status). After the record is loaded, the helper refuses a key
 * that belongs only to the other family (422 contribution_family_invalid) and
 * re-validates the body against the exact family DTO (in-kind: the existing
 * AcceptContributionDto / CompleteInKindDto; engagement: the DTOs here).
 * No DTO here has an amount, tax, receipt or status property.
 */

const INTENT_DOC = 'Client intent identifier for idempotent replay';

/** POST /alumni/contributions/{id}/accept - union of the in-kind and engagement shapes. */
export class AlumniContributionAcceptRequestDto {
  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: `${INTENT_DOC} (engagement: a UUID)`,
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiPropertyOptional({
    description:
      'Version the caller last saw (in-kind: acceptance version; engagement: transition version; 0 before the first)',
    minimum: 0,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  expected_version?: number;

  @ApiPropertyOptional({
    description:
      'Engagement only: the agreed service instant (ISO 8601 with offset). Refused for in-kind records.',
    format: 'date-time',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  scheduled_at?: string;
}

/** POST /alumni/contributions/{id}/complete - union of the in-kind and engagement shapes. */
export class AlumniContributionCompleteRequestDto {
  @ApiProperty({ description: INTENT_DOC, maxLength: 128 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiPropertyOptional({
    description: 'Version the caller last saw (compare-and-swap)',
    minimum: 0,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  expected_version?: number;

  @ApiPropertyOptional({
    description: 'In-kind only: independent custody evidence reference',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  evidence_reference?: string;

  @ApiPropertyOptional({
    description: 'In-kind only: custody actually confirmed by the evidence',
    enum: ['received', 'partially_received'],
  })
  @IsOptional()
  @IsIn(['received', 'partially_received'])
  custody_outcome?: 'received' | 'partially_received';

  @ApiPropertyOptional({
    description:
      'Current principal-to-alumnus relationship version, re-checked by every transition of either family (FR-003); required',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  relationship_version_id?: string;

  @ApiPropertyOptional({
    description:
      'Engagement only: independent evidence that the service was performed (required)',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  completion_evidence_ref?: string;
}

/** Engagement OFFERED -> SCHEDULED (offer acceptance). */
export class AlumniContributionEngagementScheduleDto {
  @ApiProperty({ description: INTENT_DOC, format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Agreed service instant (ISO 8601 with offset)',
    format: 'date-time',
  })
  @IsISO8601({ strict: true })
  scheduled_at!: string;

  @ApiPropertyOptional({
    description: 'Transition version the caller last saw (0 before the first)',
    minimum: 0,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  expected_version?: number;
}

/** Engagement SCHEDULED -> COMPLETED_EVIDENCED; evidence is mandatory. */
export class AlumniContributionEngagementCompleteDto {
  @ApiProperty({ description: INTENT_DOC, format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Current principal-to-alumnus relationship version',
    format: 'uuid',
  })
  @IsUUID()
  relationship_version_id!: string;

  @ApiProperty({
    description: 'Independent evidence that the service was performed',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  completion_evidence_ref!: string;

  @ApiPropertyOptional({
    description: 'Transition version the caller last saw',
    minimum: 0,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000000)
  expected_version?: number;
}

/** Engagement transition response: no money, settlement or custody is ever projected. */
export class AlumniContributionEngagementTransitionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['engagement'] })
  family!: 'engagement';

  @ApiProperty({ enum: ['SCHEDULED', 'COMPLETED_EVIDENCED'] })
  state!: 'SCHEDULED' | 'COMPLETED_EVIDENCED';

  @ApiProperty({ description: 'Append-only transition version', minimum: 1 })
  transition_version!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  scheduled_at!: string | null;

  @ApiProperty({ type: String, nullable: true })
  completion_evidence_ref!: string | null;

  @ApiProperty({ enum: [false] })
  settled!: false;

  @ApiProperty({ enum: [false] })
  custody!: false;

  @ApiProperty({ type: String, nullable: true, enum: [null] })
  monetary_amount!: null;
}

/** In-kind acceptance response (existing behaviour, documented for the dispatched route). */
export class AlumniContributionInKindAcceptResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  acceptance_id!: string;

  @ApiProperty({ minimum: 1 })
  acceptance_version!: number;

  @ApiProperty({ enum: ['ACCEPTED'] })
  state!: 'ACCEPTED';

  @ApiProperty()
  custody_outcome!: string;

  @ApiProperty({ type: String, nullable: true, enum: [null] })
  monetary_amount!: null;
}

/** In-kind custody completion response (existing behaviour). */
export class AlumniContributionInKindCompleteResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  completion_id!: string | null;

  @ApiProperty({ enum: ['CUSTODY_CONFIRMED'] })
  state!: 'CUSTODY_CONFIRMED';

  @ApiProperty({ minimum: 1 })
  acceptance_version!: number;

  @ApiProperty({ enum: ['received', 'partially_received'] })
  custody_outcome!: string;
}

/** Offer response: always OFFERED, never settled, custody or completed. */
export class AlumniContributionOfferResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['OFFERED'] })
  state!: 'OFFERED';

  @ApiProperty({ enum: [false] })
  settled!: false;

  @ApiProperty({ enum: [false] })
  custody!: false;

  @ApiProperty({ enum: [false] })
  completed!: false;

  @ApiProperty({ type: String, nullable: true, enum: [null] })
  monetary_amount!: null;

  @ApiProperty({ enum: ['not_determined'] })
  tax_treatment!: 'not_determined';
}

/** Swagger 200 schema of the family-dispatched accept route. */
export const ALUMNI_CONTRIBUTION_ACCEPT_RESPONSE_SCHEMA = {
  oneOf: [
    { $ref: getSchemaPath(AlumniContributionInKindAcceptResponseDto) },
    { $ref: getSchemaPath(AlumniContributionEngagementTransitionResponseDto) },
  ],
};

/** Swagger 200 schema of the family-dispatched complete route. */
export const ALUMNI_CONTRIBUTION_COMPLETE_RESPONSE_SCHEMA = {
  oneOf: [
    { $ref: getSchemaPath(AlumniContributionInKindCompleteResponseDto) },
    { $ref: getSchemaPath(AlumniContributionEngagementTransitionResponseDto) },
  ],
};
