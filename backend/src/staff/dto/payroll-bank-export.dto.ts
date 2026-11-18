import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';

/** Body of POST /payroll/runs/:runId/bank-exports (FR-003, FR-004). */
export class PayrollBankExportCreateDto {
  @ApiProperty({
    example: 'intent-bank-export-2026-11',
    description:
      'Idempotency intent (intent_id); a repeat returns the export it already produced',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  intentId!: string;
}

/** Query of GET /payroll/runs/:runId/bank-exports/:exportId: the purpose is re-authorized. */
export class PayrollBankExportRetrieveQueryDto {
  @ApiProperty({ enum: ['payroll.bank_file'] })
  @IsString()
  @IsIn(['payroll.bank_file'])
  purpose!: string;
}

/** Generation result: metadata only; bytes come from the separate retrieval call. */
export class PayrollBankExportMetadataResponseDto {
  @ApiProperty() exportId!: string;
  @ApiProperty() runId!: string;
  @ApiProperty() runVersion!: number;
  @ApiProperty({ example: 'payroll.bank_file' }) purpose!: string;
  @ApiProperty({ example: 'ZAR' }) currency!: string;
  @ApiProperty() employeeCount!: number;
  @ApiProperty() contentDigest!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'NestJS file-capability reference; null until a file capability is admitted (bytes are retrieved through this API only)',
  })
  fileRef!: string | null;
  @ApiProperty({ example: 'Export is not payment' }) notice!: string;
}

/** Retrieval result: the content-addressed bytes plus their metadata. */
export class PayrollBankExportFileResponseDto extends PayrollBankExportMetadataResponseDto {
  @ApiProperty({ description: 'Bank file bytes (text/csv content)' })
  bytes!: string;
}
