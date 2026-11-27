import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Body of POST /payroll/runs/:runId/payslips (FR-023). */
export class PayrollPayslipIssueDto {
  @ApiProperty({
    example: 'intent-payslips-2026-11',
    description:
      'Idempotency intent (intent_id); a repeat returns the payslips already issued for this calculation',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  intentId!: string;
}

/** GET /payroll/payslips query ("my payslips"): keyset page, default 25, at most 100. */
export class PayrollPayslipListQueryDto {
  @ApiPropertyOptional({ description: 'Opaque keyset cursor (nextCursor)' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PayrollPayslipIssueItemResponseDto {
  @ApiProperty() payslipId!: string;
  @ApiProperty() employeeId!: string;
  @ApiProperty() contentDigest!: string;
  @ApiProperty({ description: 'True when this payslip was already issued' })
  replay!: boolean;
}

export class PayrollPayslipIssueResponseDto {
  @ApiProperty() runId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty() issued!: number;
  @ApiProperty({ type: [PayrollPayslipIssueItemResponseDto] })
  payslips!: PayrollPayslipIssueItemResponseDto[];
  @ApiProperty({ description: 'States that a payslip is not proof of payment' })
  notice!: string;
}

export class PayrollPayslipLineResponseDto {
  @ApiProperty({
    enum: ['EARNING', 'DEDUCTION', 'TAX', 'EMPLOYER_CONTRIBUTION', 'NET'],
  })
  kind!: string;
  @ApiProperty({ example: '1000.00', description: 'Exact decimal string' })
  amount!: string;
  @ApiProperty({ type: String, nullable: true }) ruleId!: string | null;
  @ApiProperty() sourceRef!: string;
}

/** One payslip: minimum-data projection of the approved version (FR-023, FR-024). */
export class PayrollPayslipResponseDto {
  @ApiProperty() payslipId!: string;
  @ApiProperty({ enum: ['PAYSLIP'] }) kind!: string;
  @ApiProperty() employeeId!: string;
  @ApiProperty() runId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty({ example: 'ZAR' }) currency!: string;
  @ApiProperty() calculationDigest!: string;
  @ApiProperty({ type: [PayrollPayslipLineResponseDto] })
  lines!: PayrollPayslipLineResponseDto[];
  @ApiProperty() contentDigest!: string;
  @ApiProperty() notice!: string;
}

export class PayrollPayslipListItemResponseDto {
  @ApiProperty() payslipId!: string;
  @ApiProperty() runId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty() employeeId!: string;
  @ApiProperty({ type: String, nullable: true }) userId!: string | null;
  @ApiProperty() currency!: string;
  @ApiProperty() calculationDigest!: string;
  @ApiProperty() contentDigest!: string;
  @ApiProperty() issuedAt!: string;
}

export class PayrollPayslipPageResponseDto {
  @ApiProperty({ type: [PayrollPayslipListItemResponseDto] })
  items!: PayrollPayslipListItemResponseDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty() notice!: string;
}
