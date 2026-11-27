import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  ACADEMIC_COHORT_MAX,
  ACADEMIC_DECIMAL_PATTERN,
} from './academic-publication-common.dto';

export class AcademicPublicationBulkDraftEntryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'null leaves the learner unchanged',
  })
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @Matches(ACADEMIC_DECIMAL_PATTERN)
  value!: string | null;
}

/** Preview an explicit bulk draft change (BP-GRADE-BULK-DRAFT-001; disabled). */
export class AcademicPublicationBulkDraftPreviewDto {
  @ApiProperty({ type: [AcademicPublicationBulkDraftEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(ACADEMIC_COHORT_MAX)
  @ValidateNested({ each: true })
  @Type(() => AcademicPublicationBulkDraftEntryDto)
  entries!: AcademicPublicationBulkDraftEntryDto[];
}

/** Confirm a previewed bulk draft change; the digest binds the exact bases and values. */
export class AcademicPublicationBulkDraftConfirmDto extends AcademicPublicationBulkDraftPreviewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Digest returned by the preview' })
  @IsString()
  @MaxLength(128)
  preview_digest!: string;
}

/** Apply one named status to the remaining unmarked learners (BP-ATTENDANCE-BULK-001; disabled). */
export class AcademicPublicationAttendanceBulkMarkDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'One enabled status code; never defaulted' })
  @IsString()
  @MaxLength(50)
  status!: string;

  @ApiProperty({
    description: 'Digest of the announced scope the teacher confirmed',
  })
  @IsString()
  @MaxLength(128)
  confirmed_scope_digest!: string;
}
