import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsUUID } from 'class-validator';
import { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

export class ConductReviewQueryDto extends ConductSafetyAssignmentListQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ enum: ['purpose', 'safety'] })
  @IsIn(['purpose', 'safety'])
  family!: 'purpose' | 'safety';
  @ApiProperty({ enum: ['reviews', 'people', 'records', 'mine'] })
  @IsIn(['reviews', 'people', 'records', 'mine'])
  view!: 'reviews' | 'people' | 'records' | 'mine';
}

export class ConductReviewRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
  @ApiPropertyOptional() version?: number;
  @ApiPropertyOptional() act?: string;
  @ApiPropertyOptional() can_decide?: boolean;
  @ApiPropertyOptional({ format: 'uuid' }) principal_id?: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  behavior_incident_id?: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  measure_id?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) partition?:
    string | null;
  @ApiPropertyOptional({ format: 'date-time', nullable: true, type: String })
  expires_at?: string | null;
}

export class ConductReviewPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ConductReviewRowDto] })
  @Type(() => ConductReviewRowDto)
  data!: ConductReviewRowDto[];
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) nextCursor!:
    string | null;
  @ApiPropertyOptional({ format: 'uuid' }) authority_grant_id?: string;
  @ApiPropertyOptional() expected_authority_version?: number;
  @ApiPropertyOptional({ format: 'uuid' }) policy_version_id?: string;
}
