import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** One keyset page request, at most 100 rows. */
export class WorkflowPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Opaque cursor from the previous page meta.nextCursor',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

export class WorkflowTransitionRecordsQueryDto extends WorkflowPageQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'School picked from the operator school list',
  })
  @IsUUID()
  organization_id!: string;
}

export class WorkflowPageMetaDto {
  @ApiProperty({ maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class WorkflowSchoolOptionDto {
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() school_name!: string;
  @ApiProperty() tenant_name!: string;
}

export class WorkflowSchoolPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [WorkflowSchoolOptionDto], maxItems: 100 })
  data!: WorkflowSchoolOptionDto[];
  @ApiProperty({ type: WorkflowPageMetaDto }) meta!: WorkflowPageMetaDto;
}

export class WorkflowSubjectOptionDto {
  @ApiProperty() transition_id!: string;
}

export class WorkflowSubjectPageDto {
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';
  @ApiProperty({ type: [WorkflowSubjectOptionDto], maxItems: 100 })
  data!: WorkflowSubjectOptionDto[];
  @ApiProperty({ type: WorkflowPageMetaDto }) meta!: WorkflowPageMetaDto;
}

/** Control-plane facts of one committed transition: no reason, no actor. */
export class WorkflowTransitionRecordDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() aggregate_type!: string;
  @ApiProperty({ format: 'uuid' }) aggregate_id!: string;
  @ApiProperty() transition_id!: string;
  @ApiProperty() contract_version!: string;
  @ApiProperty() base_version!: string;
  @ApiProperty() result_version!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class WorkflowTransitionRecordPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [WorkflowTransitionRecordDto], maxItems: 100 })
  data!: WorkflowTransitionRecordDto[];
  @ApiProperty({ type: WorkflowPageMetaDto }) meta!: WorkflowPageMetaDto;
}
