import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length, Matches } from 'class-validator';
import { RECRUITMENT_DECIMAL_PATTERN } from './recruitment-requisition.dto';

const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

/** Issue an immutable offer against a published requisition (FR-003). Money is an exact decimal string. */
export class IssueRecruitmentOfferDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same offer.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The published requisition this offer is made under.',
  })
  @IsUUID()
  requisition_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The application this offer is made for. A new offer after a withdrawal becomes the next version and supersedes the withdrawn one.',
  })
  @IsUUID()
  application_id!: string;

  @ApiProperty({
    type: String,
    example: '1200.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  @Matches(RECRUITMENT_DECIMAL_PATTERN)
  compensation_min!: string;

  @ApiProperty({
    type: String,
    example: '1500.00',
    description: 'Exact decimal string, never a JSON number.',
  })
  @Matches(RECRUITMENT_DECIMAL_PATTERN)
  compensation_max!: string;

  @ApiProperty({ example: 'KES', description: 'ISO 4217 currency code.' })
  @Matches(CURRENCY_PATTERN)
  currency!: string;

  @ApiProperty({ type: String, format: 'date', example: '2027-01-15' })
  @Matches(ISO_DATE_PATTERN)
  start_date!: string;

  @ApiProperty({
    maxLength: 255,
    description: 'Reference to the employment terms document.',
  })
  @IsString()
  @Length(1, 255)
  terms_ref!: string;
}

/** Candidate acceptance over the exact offer-terms version, with an evidence reference (FR-003/FR-004). */
export class AcceptRecruitmentOfferDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same outcome.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The terms_digest of the exact offer version being accepted.',
  })
  @Matches(SHA256_HEX_PATTERN)
  terms_digest!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'A delivered delivery of this offer, picked from its acceptance evidence list.',
  })
  @IsUUID()
  acceptance_evidence_ref!: string;
}

/** Reject or withdraw an issued offer (idempotent by intent_id). */
export class OfferIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id; a replay returns the same outcome.',
  })
  @IsUUID()
  intent_id!: string;
}
