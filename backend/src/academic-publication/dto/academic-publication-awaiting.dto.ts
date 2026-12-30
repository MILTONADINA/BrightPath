import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AcademicPublicationReviewVersionDto } from './academic-publication-review-queue.dto';

/** Keyset page of the school's approved, unpublished grade versions (FR-022). */
export class AcademicPublicationAwaitingQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Last version id seen' })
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

export class AcademicPublicationAwaitingItemDto {
  @ApiProperty({ type: String, nullable: true })
  assessment_name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  subject_name!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Name, else admission number, of the learner of this school',
  })
  learner_name!: string | null;

  @ApiProperty({ type: AcademicPublicationReviewVersionDto })
  version!: AcademicPublicationReviewVersionDto;
}

export class AcademicPublicationAwaitingPageDto {
  @ApiProperty({ type: [AcademicPublicationAwaitingItemDto] })
  items!: AcademicPublicationAwaitingItemDto[];

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
