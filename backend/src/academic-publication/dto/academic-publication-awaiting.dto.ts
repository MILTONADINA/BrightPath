import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Keyset page of one assessment's approved, unpublished versions (FR-020). */
export class AcademicPublicationAwaitingQueryDto {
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

/** What a publisher may read of one version waiting for publication. */
export class AcademicPublicationAwaitingRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) assessment_id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ enum: ['APPROVED'] }) state!: string;
  @ApiProperty({ type: String, nullable: true }) value!: string | null;
  @ApiProperty({ enum: ['NOT_ENTERED', 'ENTERED'] }) value_status!: string;
  @ApiProperty() max_value!: string;
}

export class AcademicPublicationAwaitingPageDto {
  @ApiProperty({ type: [AcademicPublicationAwaitingRowDto] })
  items!: AcademicPublicationAwaitingRowDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
