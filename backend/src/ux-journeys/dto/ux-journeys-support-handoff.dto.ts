import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  SUPPORT_HANDOFF_STATES,
  SUPPORT_HANDOFF_SUBJECT_KINDS,
  type SupportHandoffState,
  type SupportHandoffSubjectKind,
} from '../../common/graph-ux-journeys-policy-helper';

/** Opaque reference: no spaces, so free-text PII cannot be smuggled in. */
const OPAQUE_REF = /^[A-Za-z0-9._:-]+$/;

/**
 * POST /support/handoffs. Minimum data only: opaque references, no free
 * text, no amount, no approval and no custody field. The global whitelist
 * pipe refuses any other property (forbidNonWhitelisted).
 */
export class UxJourneysCreateSupportHandoffDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school (ADR-006)' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: SUPPORT_HANDOFF_SUBJECT_KINDS })
  @IsIn(SUPPORT_HANDOFF_SUBJECT_KINDS)
  subject_kind!: SupportHandoffSubjectKind;

  @ApiProperty({ maxLength: 120, pattern: OPAQUE_REF.source })
  @IsString()
  @MaxLength(120)
  @Matches(OPAQUE_REF)
  subject_ref!: string;

  @ApiProperty({
    maxLength: 200,
    pattern: OPAQUE_REF.source,
    description:
      'Reference to the minimum identity record (e.g. paper form id)',
  })
  @IsString()
  @MaxLength(200)
  @Matches(OPAQUE_REF)
  minimum_data_ref!: string;
}

export class UxJourneysReconcileSupportHandoffDto {
  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Version the caller last read (CAS)',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ maxLength: 200, pattern: OPAQUE_REF.source })
  @IsString()
  @MaxLength(200)
  @Matches(OPAQUE_REF)
  reconciliation_ref!: string;
}

export class UxJourneysSupportHandoffListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ enum: SUPPORT_HANDOFF_STATES })
  @IsOptional()
  @IsIn(SUPPORT_HANDOFF_STATES)
  state?: SupportHandoffState;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value,
  )
  limit?: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class UxJourneysSupportHandoffDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ enum: SUPPORT_HANDOFF_SUBJECT_KINDS })
  subject_kind!: string;
  @ApiProperty() subject_ref!: string;
  @ApiProperty() minimum_data_ref!: string;
  @ApiProperty({ enum: SUPPORT_HANDOFF_STATES }) state!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) opened_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) opened_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  reconciled_at!: Date | null;
  @ApiProperty({ description: 'Signal unreconciled_handoff_age, seconds' })
  unreconciled_age_seconds!: number;
}

export class UxJourneysSupportHandoffPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}

export class UxJourneysSupportHandoffPageDto {
  @ApiProperty({ type: [UxJourneysSupportHandoffDto] })
  data!: UxJourneysSupportHandoffDto[];
  @ApiProperty({ type: UxJourneysSupportHandoffPageMetaDto })
  meta!: UxJourneysSupportHandoffPageMetaDto;
}
