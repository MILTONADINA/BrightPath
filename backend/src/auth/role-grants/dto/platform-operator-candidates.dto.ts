import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class PlatformOperatorCandidatesQueryDto {
  @ApiPropertyOptional({ type: 'integer', default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of a page' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class PlatformOperatorCandidateDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, nullable: true }) display_name!: string | null;
}

export class PlatformOperatorCandidatesResponseDto {
  @ApiProperty({ type: [PlatformOperatorCandidateDto], maxItems: 100 })
  items!: PlatformOperatorCandidateDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
