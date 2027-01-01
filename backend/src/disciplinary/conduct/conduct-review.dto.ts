import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { ConductAuthorityCeremonyDto } from './conduct-authority.dto';
import {
  CONDUCT_PARTITIONS,
  type ConductPartition,
} from './conduct-disclosure.policy';

export class ConductReviewDto extends ConductAuthorityCeremonyDto {
  @ApiProperty({ enum: ['purpose', 'safety'] })
  @IsIn(['purpose', 'safety'])
  family!: 'purpose' | 'safety';

  @ApiProperty({ enum: ['draft', 'approve', 'end'] })
  @IsIn(['draft', 'approve', 'end'])
  act!: 'draft' | 'approve' | 'end';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  draft_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  principal_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  behavior_incident_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  measure_id?: string;

  @ApiPropertyOptional({ enum: CONDUCT_PARTITIONS })
  @IsOptional()
  @IsIn(CONDUCT_PARTITIONS)
  partition?: ConductPartition;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString({ strict: true })
  expires_at?: string;
}
