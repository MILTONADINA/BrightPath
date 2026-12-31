import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FEE_KINDS, type FeeKind } from './fee-replacement.dto';

/** FR-019.j: `new_fee` is charged in addition to the billed `old_fee`. */
export class RecordFeeAdditionDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'The refused batch item; the server reads the school from its row',
  })
  @IsUUID()
  batch_item_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ enum: FEE_KINDS })
  @IsIn(FEE_KINDS)
  new_fee_kind!: FeeKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  new_fee_id!: string;

  @ApiProperty({ enum: FEE_KINDS })
  @IsIn(FEE_KINDS)
  old_fee_kind!: FeeKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  old_fee_id!: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class FeeAdditionsQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'next_cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export const FEE_ADDITION_STATUSES = [
  'waiting',
  'approved',
  'withdrawn',
] as const;

export class FeeAdditionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: FEE_ADDITION_STATUSES })
  status!: (typeof FEE_ADDITION_STATUSES)[number];
}

export class FeeAdditionRowDto extends FeeAdditionDto {
  @ApiProperty() school_name!: string;
  @ApiProperty() new_fee_name!: string;
  @ApiProperty() old_fee_name!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ description: 'The caller drafted it' }) mine!: boolean;
}

export class FeeAdditionPageDto {
  @ApiProperty({ type: [FeeAdditionRowDto] }) rows!: FeeAdditionRowDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}
