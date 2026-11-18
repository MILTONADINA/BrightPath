import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

export class PayrollReconciliationDto {
  @ApiProperty({
    description:
      'Replay key (intent_id): the same reconciliation is recorded once',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[^|]+$/)
  reconciliationId!: string;

  @ApiProperty() @IsString() @MaxLength(256) runId!: string;

  @ApiProperty({ description: 'Instruction being reconciled' })
  @IsString()
  @MaxLength(256)
  @Matches(/^[^|]+$/)
  instructionId!: string;

  @ApiProperty({
    description:
      'Authenticated payroll_provider_evidence row for this instruction; required for SETTLED or RETURNED',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[^|]+$/)
  providerEvidenceId!: string;

  @ApiProperty({ enum: ['SETTLED', 'RETURNED'] })
  @IsIn(['SETTLED', 'RETURNED'])
  outcome!: 'SETTLED' | 'RETURNED';
}
