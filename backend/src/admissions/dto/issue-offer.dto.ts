import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * BP-ADMISSION-OFFER-ISSUE-001 body. `base_offer_version` is the version the
 * issuer read (0 when no offer exists); a mismatch is a stale base. `terms_version`
 * must equal the school's current OFFER_TERMS version. `local_deadline` is a
 * school-local calendar date (YYYY-MM-DD); `expires_at` is an absolute instant.
 */
export class IssueOfferDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 60, description: 'Current OFFER_TERMS version' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  terms_version!: string;

  @ApiProperty({ format: 'date-time', description: 'Offer expiry (instant)' })
  @IsDateString()
  expires_at!: string;

  @ApiProperty({
    example: '2026-12-15',
    description: 'School-local response deadline (YYYY-MM-DD)',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  local_deadline!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Offer version the issuer read (0 when none is current)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_offer_version!: number;
}
