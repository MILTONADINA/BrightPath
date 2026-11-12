import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

export const DISCLOSURE_TEXT_MAX_LENGTH = 500;
export const DISCLOSURE_MAX_FIELDS = 20;

/**
 * A disclosure request (FR-003). Every element is optional at the transport
 * layer so an incomplete request returns the spec's 422 COUNSELING.DISCLOSURE.
 * INCOMPLETE rather than a generic 400. An emergency label is only a label:
 * urgency never substitutes for the lawful basis.
 */
export class RequestDisclosureDto {
  @ApiPropertyOptional({ maxLength: DISCLOSURE_TEXT_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(DISCLOSURE_TEXT_MAX_LENGTH)
  reason?: string;

  @ApiPropertyOptional({ maxLength: DISCLOSURE_TEXT_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(DISCLOSURE_TEXT_MAX_LENGTH)
  recipient?: string;

  @ApiPropertyOptional({
    maxLength: 40,
    description: 'Must be listed by the active counseling policy version',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  lawful_basis_code?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Exact case fields to release',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(DISCLOSURE_MAX_FIELDS)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  fields?: string[];

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'The recipient as a principal. Only a disclosure that names one can be seen by its recipient once approved.',
  })
  @IsOptional()
  @IsUUID()
  recipient_principal_id?: string;

  @ApiPropertyOptional({ enum: ['EMERGENCY', 'ROUTINE'] })
  @IsOptional()
  @IsIn(['EMERGENCY', 'ROUTINE'])
  urgency?: 'EMERGENCY' | 'ROUTINE';

  @ApiProperty({ format: 'uuid', description: 'Request intent' })
  @IsUUID()
  intent_id!: string;
}

export class DisclosureRequestDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['PENDING'] })
  state!: string;
}

/** A decision on one PENDING disclosure. The reason is a policy code, not text. */
export class DecideDisclosureDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT'] })
  @IsIn(['APPROVE', 'REJECT'])
  decision!: 'APPROVE' | 'REJECT';

  @ApiProperty({ maxLength: 40, example: 'basis_confirmed' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,39}$/)
  policy_reason_code!: string;

  @ApiProperty({ format: 'uuid', description: 'Decision intent' })
  @IsUUID()
  intent_id!: string;
}

export class DisclosureDecisionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  state!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decided_at!: string | null;
}

/** Page request for the recipient's disclosures: keyset, at most 100 per page. */
export class ReceivedDisclosureQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last disclosure id from the prior page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

/**
 * What a recipient sees of an approved disclosure: the recorded elements only
 * (reason, recipient, lawful basis, exact fields) and the decision time. No case
 * id, requester, decider, note text or any field not listed.
 */
export class ReceivedDisclosureDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty()
  recipient!: string;

  @ApiProperty()
  lawful_basis_code!: string;

  @ApiProperty({ type: [String] })
  fields!: string[];

  @ApiProperty({ format: 'date-time' })
  decided_at!: string;
}

export class ReceivedDisclosurePageDto {
  @ApiProperty({ type: [ReceivedDisclosureDto] })
  items!: ReceivedDisclosureDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
