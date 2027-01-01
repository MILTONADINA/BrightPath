import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

export class HeadedDepartmentListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @Matches(new RegExp(`^${UUID}$`, 'i'))
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class DepartmentMeanListQueryDto {
  @ApiPropertyOptional({ description: 'subject id and class id, colon joined' })
  @IsOptional()
  @Matches(new RegExp(`^${UUID}:${UUID}$`, 'i'))
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class HeadedDepartmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class HeadedDepartmentPageDto {
  @ApiProperty({ type: [HeadedDepartmentDto], maxItems: 100 })
  items!: HeadedDepartmentDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class DepartmentMeanDto {
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty() subject_name!: string;
  @ApiProperty({ format: 'uuid' }) class_id!: string;
  @ApiProperty() class_name!: string;
  @ApiProperty() learner_count!: number;
  @ApiProperty({ type: String, nullable: true }) mean_score!: string | null;
  @ApiProperty({ type: String, nullable: true }) max_value!: string | null;
  @ApiProperty({ enum: ['CALCULATED', 'MIXED_MAXIMUM'] })
  mean_status!: 'CALCULATED' | 'MIXED_MAXIMUM';
}

export class DepartmentMeanPageDto {
  @ApiProperty({ type: [DepartmentMeanDto], maxItems: 100 })
  items!: DepartmentMeanDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
