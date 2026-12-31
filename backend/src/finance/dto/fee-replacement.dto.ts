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

export const FEE_KINDS = ['structure', 'item'] as const;
export type FeeKind = (typeof FEE_KINDS)[number];

/** FR-019.b: one fee replaces another. Name exactly one replaced fee. */
export class RecordFeeReplacementDto {
  @ApiProperty({ enum: FEE_KINDS })
  @IsIn(FEE_KINDS)
  fee_kind!: FeeKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fee_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  replaces_fee_structure_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  replaces_fee_item_id?: string;

  @ApiProperty({ minLength: 3, maxLength: 500 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class FeeReplacementResponseDto {
  @ApiProperty({ enum: FEE_KINDS }) fee_kind!: FeeKind;
  @ApiProperty({ format: 'uuid' }) fee_id!: string;
  @ApiProperty({ format: 'uuid' }) lineage_id!: string;
}

export class FeeReplacementRefusalsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  batch_id!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'next_cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class NamedFeeDto {
  @ApiProperty({ enum: FEE_KINDS }) kind!: FeeKind;
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class FeeReplacementRefusalDto {
  @ApiProperty({ format: 'uuid' }) item_id!: string;
  @ApiProperty({ type: [NamedFeeDto] }) new_fees!: NamedFeeDto[];
  @ApiProperty({ type: [NamedFeeDto] }) old_fees!: NamedFeeDto[];
}

export class FeeReplacementRefusalPageDto {
  @ApiProperty({ type: [FeeReplacementRefusalDto] })
  rows!: FeeReplacementRefusalDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty() complete!: boolean;
}
