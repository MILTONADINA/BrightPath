import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class ConductSafetyAssignmentListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'nextCursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class ConductSafetyAssignmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ format: 'uuid' }) user_id!: string;
  @ApiProperty() capability!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  granted_by!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) granted_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  revoked_at!: Date | null;
}

export class ConductSafetyAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ConductSafetyAssignmentRowDto] })
  @Type(() => ConductSafetyAssignmentRowDto)
  data!: ConductSafetyAssignmentRowDto[];

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;
}
