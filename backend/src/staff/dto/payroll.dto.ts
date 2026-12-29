import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** D29-STORED-FIGURES: the school and the period, and no figure. */
export class PayrollRunCreateDto {
  @ApiProperty() @IsUUID() organizationId!: string;
  @ApiProperty({ example: '2026-11-01' })
  @Matches(ISO_DATE)
  periodStart!: string;
  @ApiProperty({ example: '2026-11-30' }) @Matches(ISO_DATE) periodEnd!: string;
}

export class PayrollAcceptanceDto {
  @ApiProperty() @IsString() @MaxLength(128) batchId!: string;
  @ApiProperty() @IsString() @MaxLength(128) evidenceRef!: string;
  @ApiProperty({ enum: ['SANDBOX', 'LIVE'] })
  @IsIn(['SANDBOX', 'LIVE'])
  environment!: 'SANDBOX' | 'LIVE';
  @ApiProperty({
    description: 'HMAC-SHA256 over batchId|evidenceRef|environment',
  })
  @IsString()
  @MaxLength(128)
  signature!: string;

  @ApiPropertyOptional({
    description:
      'FR-009: instructions this partial acknowledgement accepts; omitted ones stay indeterminate. Signed with the statement. Absent means the whole batch.',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(256, { each: true })
  acceptedInstructionIds?: string[];
}

export class PayrollReturnDto {
  @ApiProperty({
    description: 'Replay key: the same return is recorded once (FR-019)',
  })
  @IsString()
  @MaxLength(128)
  returnId!: string;

  @ApiProperty({ description: 'Instruction the bank returned' })
  @IsString()
  @MaxLength(256)
  instructionId!: string;

  @ApiProperty() @IsString() @MaxLength(128) evidenceRef!: string;

  @ApiProperty({ enum: ['SANDBOX', 'LIVE'] })
  @IsIn(['SANDBOX', 'LIVE'])
  environment!: 'SANDBOX' | 'LIVE';

  @ApiProperty({
    description:
      'HMAC-SHA256 over return:<returnId>:<instructionId>:<employeeId>:<amount>:<currency>|evidenceRef|environment',
  })
  @IsString()
  @MaxLength(128)
  signature!: string;
}

export class PayrollAggregateQueryDto {
  @ApiProperty({
    example: 'payroll.bank_file',
    description:
      'Purpose the aggregate is requested for; only "payroll" is served (FR-028)',
  })
  @IsString()
  @MaxLength(64)
  purpose!: string;
}
