import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class StaffCandidateQueryDto {
  @ApiPropertyOptional({
    description: 'Threshold: the last id of the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('loose')
  after?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class HireExistingMemberDto {
  @ApiProperty({
    description: 'A member chosen from the staff-candidates list',
    format: 'uuid',
  })
  @IsUUID('loose')
  userId!: string;
}

export class StaffCandidateDto {
  @ApiProperty({ format: 'uuid' }) userId!: string;
  @ApiProperty() displayName!: string;
}

export class StaffCandidatePageDto {
  @ApiProperty({ type: [StaffCandidateDto] }) items!: StaffCandidateDto[];
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class HiredStaffRecordDto {
  @ApiProperty({ format: 'uuid' }) staffId!: string;
  @ApiProperty({ format: 'uuid' }) userId!: string;
  @ApiProperty({ format: 'uuid' }) organizationId!: string;
  @ApiProperty({ description: 'A hire grants nothing (FR-013)' })
  accessGranted!: false;
}
