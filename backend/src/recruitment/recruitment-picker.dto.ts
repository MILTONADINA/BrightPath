import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { RecruitmentDecisionViewDto } from './recruitment-application-response.dto';

export class RecruitmentPickerQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Keyset cursor.' })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class RecruitmentStaffOptionsQueryDto extends RecruitmentPickerQueryDto {
  @ApiProperty({ format: 'uuid', description: 'The leaf school.' })
  @IsUUID()
  organization_id!: string;
}

export class RecruitmentStaffOptionDto {
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() designation!: string;
  @ApiProperty({ type: String, nullable: true }) department!: string | null;
}

export class RecruitmentStaffOptionPageDto {
  @ApiProperty({ type: [RecruitmentStaffOptionDto] })
  data!: RecruitmentStaffOptionDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}

export class RecruitmentDecisionPageDto {
  @ApiProperty({ type: [RecruitmentDecisionViewDto] })
  data!: RecruitmentDecisionViewDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_after!: string | null;
}
