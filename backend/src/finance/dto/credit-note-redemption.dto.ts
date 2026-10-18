import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
import { IsExactMoney } from '../../common/exact-money.decorator';

const FIXED_2 = '^-?\\d+\\.\\d{2}$';

export class CreditNoteListQueryDto {
  @ApiProperty({
    description: 'Student whose available credit notes are listed',
  })
  @IsUUID('4')
  studentId!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque continuation cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  after?: string;
}

export class ApplyCreditNoteDto {
  @ApiProperty({ description: 'Invoice receiving the credit' })
  @IsUUID('4')
  invoiceId!: string;

  @ApiProperty({ type: String, example: '25.00' })
  @IsExactMoney({ min: '0.01', max: '10000000' })
  amount!: string;

  @ApiProperty({
    description: 'Stable UUID identifying this redemption attempt',
  })
  @IsUUID('4')
  clientRequestId!: string;
}

export class CreditNoteResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  student_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  refund_id!: string | null;

  @ApiProperty({ type: String, example: '50.00', pattern: FIXED_2 })
  amount!: string;

  @ApiProperty({ type: String, example: '25.00', pattern: FIXED_2 })
  remaining_balance!: string;

  @ApiProperty({ minLength: 3, maxLength: 3, example: 'KES' })
  currency!: string;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ enum: ['active'] })
  status!: 'active';

  @ApiProperty({ type: String, format: 'date', nullable: true })
  expires_at!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  created_at!: string;
}

export class CreditNotePageMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;

  @ApiProperty({ pattern: '^[a-f0-9]{32}$' })
  generation!: string;
}

export class CreditNotePageResponseDto {
  @ApiProperty({ enum: [true] })
  success!: true;

  @ApiProperty({ type: () => [CreditNoteResponseDto] })
  data!: CreditNoteResponseDto[];

  @ApiProperty({ type: CreditNotePageMetaDto })
  meta!: CreditNotePageMetaDto;
}

export class CreditNoteApplicationResponseDto {
  @ApiProperty({ enum: [true] })
  success!: true;

  @ApiProperty({ format: 'uuid' })
  applicationId!: string;

  @ApiProperty({ type: String, example: '0.00', pattern: FIXED_2 })
  newBalance!: string;

  @ApiProperty({
    description: 'Canonical ISO-4217 currency of newBalance',
    minLength: 3,
    maxLength: 3,
    example: 'KES',
  })
  currency!: string;

  @ApiProperty({ enum: ['active', 'used'] })
  creditNoteStatus!: 'active' | 'used';

  @ApiProperty()
  replayed!: boolean;
}
