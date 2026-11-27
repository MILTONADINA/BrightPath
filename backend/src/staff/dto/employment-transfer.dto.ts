import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
import { EMPLOYMENT_TRANSFER_GATES } from '../employment-transfer.rules';

/**
 * Record an employment transfer to another school (feature-16 FR-018). The body has
 * no salary, grade, department or contract field: a transfer record never moves
 * terms or compensation implicitly; the effective terms are an explicit reference.
 */
export class EmploymentTransferRecordDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same transfer',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Destination school (organization) in the same tenant',
  })
  @IsUUID()
  destination_organization_id!: string;

  @ApiProperty({
    description: 'Jurisdiction of the transfer policy, e.g. KE or NG-LA',
    example: 'KE',
  })
  @Matches(/^[A-Z]{2}(-[A-Z0-9]{1,6})?$/)
  jurisdiction!: string;

  @ApiProperty({
    description: 'Effective date (YYYY-MM-DD)',
    example: '2027-01-06',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  effective_date!: string;

  @ApiProperty({
    description:
      'Reference to the effective employment terms at the destination',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  effective_terms_ref!: string;

  @ApiPropertyOptional({
    description: "Reference to the employee's consent record",
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  consent_ref?: string;

  @ApiPropertyOptional({
    description: 'The consent was verified (required for consent to count)',
  })
  @IsOptional()
  @IsBoolean()
  consent_verified?: boolean;

  @ApiPropertyOptional({
    description:
      'Reference to the legal requirement for the transfer, when not consent-based',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  legal_requirement_ref?: string;
}

export class EmploymentTransferRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() staff_id!: string;
  @ApiProperty({ description: 'Source (current employing) school' })
  organization_id!: string;
  @ApiProperty() destination_organization_id!: string;
  @ApiProperty({ type: String, format: 'date' }) effective_date!: Date;
  @ApiProperty() effective_terms_ref!: string;
  @ApiProperty({ nullable: true, type: String }) consent_ref!: string | null;
  @ApiProperty() consent_verified!: boolean;
  @ApiProperty({ nullable: true, type: String }) legal_requirement_ref!:
    string | null;
  @ApiProperty() source_policy_version_id!: string;
  @ApiProperty() destination_policy_version_id!: string;
  @ApiProperty({ nullable: true, type: String }) prior_transfer_id!:
    string | null;
  @ApiProperty() recorded_by!: string;
}

export class EmploymentTransferEffectDto {
  @ApiProperty({ enum: [false] }) employingSchoolChanged!: false;
  @ApiProperty({ enum: [false] }) termsChanged!: false;
  @ApiProperty({ enum: [false] }) compensationChanged!: false;
}

export class EmploymentTransferResultDto {
  @ApiProperty({ type: EmploymentTransferRowDto })
  transfer!: EmploymentTransferRowDto;
  @ApiProperty({ type: EmploymentTransferEffectDto })
  effect!: EmploymentTransferEffectDto;
}

/** 422 body detail: the unmet gates. */
export class EmploymentTransferMissingGatesDto {
  @ApiProperty({ enum: EMPLOYMENT_TRANSFER_GATES, isArray: true })
  missing_gates!: string[];
}
