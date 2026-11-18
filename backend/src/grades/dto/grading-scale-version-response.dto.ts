import { ApiProperty } from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import {
  GradingScaleBandDto,
  GradingScaleRoundingDto,
} from './grading-scale-version.dto';

/** FR-003: the stored grading scale specification of one version. */
export class GradingScaleSpecResponseDto {
  @ApiProperty({ example: 'percent' }) input_unit!: string;
  @ApiProperty({ minimum: 0, maximum: 4 }) resolution_places!: number;
  @ApiProperty({ example: '0' }) domain_min!: string;
  @ApiProperty({ example: '100' }) domain_max!: string;
  @ApiProperty({ type: GradingScaleRoundingDto, nullable: true })
  rounding?: GradingScaleRoundingDto | null;
  @ApiProperty({ type: [GradingScaleBandDto] }) bands!: GradingScaleBandDto[];
}

/** Wire shape of one grading_scale_versions row with its specification. */
export class GradingScaleVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty() version_no!: number;
  /** The validated spec; the activation path returns the stored jsonb. */
  @ApiProperty({ type: GradingScaleSpecResponseDto })
  spec!: GradingScaleSpecResponseDto | Prisma.JsonValue;
}

/** FR-005: the band one exact input falls in under the scale in force. */
export class GradingScaleBandLookupResponseDto {
  @ApiProperty() version_no!: number;
  @ApiProperty({
    example: '69.5',
    description: 'Input after the declared rounding stage (exact decimal)',
  })
  rounded_value!: string;
  @ApiProperty({ type: GradingScaleBandDto }) band!: GradingScaleBandDto;
}
