import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length, Matches } from 'class-validator';

/**
 * Record a redundancy proposal once the configured gates are attached (feature-16
 * FR-012). The body deliberately has no role label, cost estimate or model score:
 * none of them can propose or decide a redundancy. Whitelisted validation rejects them.
 */
export class RecordRedundancyProposalDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay returns the same proposal',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Jurisdiction of the selection policy, e.g. ZA or NG-LA',
    example: 'ZA',
  })
  @IsString()
  @Matches(/^[A-Z]{2}(-[A-Z0-9]{1,6})?$/)
  jurisdiction!: string;

  @ApiProperty({
    description: 'Reference to the lawful consultation record',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  consultation_ref!: string;

  @ApiProperty({
    description: 'Reference to the evidence version relied on',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  evidence_version_ref!: string;

  @ApiProperty({
    description: "Reference to the employee's response",
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  employee_response_ref!: string;

  @ApiProperty({
    description: 'Reference to the written reasons',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  reasons_ref!: string;

  @ApiProperty({
    description: 'Reference to the appeal window',
    maxLength: 200,
  })
  @IsString()
  @Length(1, 200)
  appeal_window_ref!: string;
}
