import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ConductCeremonyMandateDto } from './conduct-authority-read.dto';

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
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true }) user_name!: string | null;
}

/** One family's mandate; null when the reader is not named for it. */
export class ConductAssignmentMandatesDto {
  @ApiProperty({ type: ConductCeremonyMandateDto, nullable: true })
  @Type(() => ConductCeremonyMandateDto)
  safety!: ConductCeremonyMandateDto | null;

  @ApiProperty({ type: ConductCeremonyMandateDto, nullable: true })
  @Type(() => ConductCeremonyMandateDto)
  retention!: ConductCeremonyMandateDto | null;
}

export class ConductSafetyAssignmentPageDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [ConductSafetyAssignmentRowDto], maxItems: 100 })
  @Type(() => ConductSafetyAssignmentRowDto)
  data!: ConductSafetyAssignmentRowDto[];

  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  nextCursor!: string | null;

  @ApiProperty({ type: ConductAssignmentMandatesDto })
  @Type(() => ConductAssignmentMandatesDto)
  ceremonies!: ConductAssignmentMandatesDto;
}
