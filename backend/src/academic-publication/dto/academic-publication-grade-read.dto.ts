import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Keyset page of the published projection for one assessment. */
export class AcademicPublicationPublishedQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Last learner id seen' })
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

/** Keyset page of one learner's authorized version history. */
export class AcademicPublicationHistoryQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 1,
    description: 'Return versions below this',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  before_version?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
