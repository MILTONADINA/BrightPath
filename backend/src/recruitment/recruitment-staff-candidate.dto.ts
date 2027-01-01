import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class RecruitmentStaffCandidateQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class RecruitmentStaffCandidateDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class RecruitmentStaffCandidatePageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [RecruitmentStaffCandidateDto], maxItems: 100 })
  data!: RecruitmentStaffCandidateDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
