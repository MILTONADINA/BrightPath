import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const INTENT_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * Minimum lawful application data (FR-005). Deliberately no attachment field:
 * the quarantine/USABLE file contract is not bound yet (open question), so a
 * file reference is rejected as an unknown field rather than trusted.
 */
export class AuthCeremoniesSubmitApplicationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Leaf school (ADR-006) applied to',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 32, example: '2027-T1' })
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  intended_period!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  applicant_given_name!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  applicant_family_name!: string;

  @ApiProperty({ format: 'date' })
  @IsDateString({ strict: true })
  applicant_date_of_birth!: string;

  @ApiProperty({ maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  contact_email!: string;

  @ApiPropertyOptional({ maxLength: 10, example: 'en' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  locale?: string;

  @ApiProperty({ pattern: INTENT_ID.source })
  @Matches(INTENT_ID)
  intent_id!: string;
}

export class AuthCeremoniesApplicationReceivedDto {
  @ApiProperty({ description: 'Always true; identical for duplicates' })
  received!: boolean;

  @ApiProperty({ format: 'uuid', description: 'Reference of this submission' })
  reference!: string;
}
