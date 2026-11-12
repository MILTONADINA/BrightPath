import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** GET /payroll/runs query: keyset page, default 25, at most 100. */
export class PayrollRunListQueryDto {
  @ApiPropertyOptional({
    description: 'Opaque keyset cursor from the previous page (nextCursor)',
  })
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

  @ApiPropertyOptional({
    description:
      'Restrict to one employer school the caller holds payroll authority at',
  })
  @IsOptional()
  @IsUUID()
  organizationId?: string;
}

export class PayrollRunListItemResponseDto {
  @ApiProperty() runId!: string;
  @ApiProperty() organizationId!: string;
  @ApiProperty({ example: '2026-11-01' }) periodStart!: string;
  @ApiProperty({ example: '2026-11-30' }) periodEnd!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true }) parentRunId!: string | null;
  @ApiProperty({
    enum: ['DRAFT', 'FROZEN', 'CALCULATED', 'APPROVED', 'EXPORTED', 'CLOSED'],
  })
  status!: string;
  @ApiProperty() cohortDigest!: string;
  @ApiProperty({ type: String, nullable: true })
  calculationDigest!: string | null;
  @ApiProperty() memberCount!: number;
  @ApiProperty({ example: 'ZAR' }) currency!: string;
}

export class PayrollRunPageResponseDto {
  @ApiProperty({ type: [PayrollRunListItemResponseDto] })
  items!: PayrollRunListItemResponseDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class PayrollRunApprovalResponseDto {
  @ApiProperty() approverId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty() cohortDigest!: string;
  @ApiProperty() calculationDigest!: string;
  @ApiProperty() approvedAt!: string;
  @ApiProperty({ enum: ['APPROVED', 'INVALIDATED'] }) status!: string;
}

export class PayrollRunExportRefResponseDto {
  @ApiProperty() exportId!: string;
  @ApiProperty({ example: 'payroll.bank_file' }) purpose!: string;
  @ApiProperty() contentDigest!: string;
  @ApiProperty() employeeCount!: number;
}

/** GET /payroll/runs/:runId: state, digests and counts; no money, no payee data. */
export class PayrollRunDetailResponseDto {
  @ApiProperty() runId!: string;
  @ApiProperty() version!: number;
  @ApiProperty({
    enum: ['DRAFT', 'FROZEN', 'CALCULATED', 'APPROVED', 'EXPORTED', 'CLOSED'],
  })
  status!: string;
  @ApiProperty() cohortDigest!: string;
  @ApiProperty({ type: String, nullable: true })
  calculationDigest!: string | null;
  @ApiProperty() memberCount!: number;
  @ApiProperty() organizationId!: string;
  @ApiProperty() periodStart!: string;
  @ApiProperty() periodEnd!: string;
  @ApiProperty({ type: String, nullable: true }) parentRunId!: string | null;
  @ApiProperty() currency!: string;
  @ApiProperty() approvalCurrent!: boolean;
  @ApiProperty({ type: [PayrollRunApprovalResponseDto] })
  approvals!: PayrollRunApprovalResponseDto[];
  @ApiProperty({ type: [PayrollRunExportRefResponseDto] })
  exports!: PayrollRunExportRefResponseDto[];
  @ApiProperty() instructionCount!: number;
  @ApiProperty() correctionVersionCount!: number;
}
