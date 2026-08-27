import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { INVOICE_STATUSES } from '../finance/invoice-status';
import {
  IsCanonicalCsv,
  NormalizeCanonicalCsv,
} from '../finance/dto/canonical-csv-query.decorator';

export class FinancialInvoiceListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({
    example: 'pending,partial,overdue',
    description: 'Unique comma-separated canonical invoice statuses',
  })
  @IsOptional()
  @NormalizeCanonicalCsv()
  @IsString()
  @MaxLength(200)
  @IsCanonicalCsv(INVOICE_STATUSES)
  status?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 100;

  @ApiPropertyOptional({ description: 'Opaque continuation cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class FinancialPaymentListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 100;

  @ApiPropertyOptional({ description: 'Opaque continuation cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}
