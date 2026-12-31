import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { SecuritySchoolSelectionDto } from './security-school-selection.dto';

export class RoundOptionsQueryDto extends SecuritySchoolSelectionDto {
  @ApiProperty({ enum: ['officer', 'round'] })
  @IsIn(['officer', 'round'])
  kind!: 'officer' | 'round';

  @ApiPropertyOptional({ format: 'uuid', description: 'next_cursor before' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class RoundOptionView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
}

export class RoundOptionPage {
  @ApiProperty({ type: [RoundOptionView], maxItems: 100 })
  data!: RoundOptionView[];
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
