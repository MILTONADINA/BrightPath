import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { GRADE_PUBLICATION_AUDIENCES } from '../grade-version-states';
import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
} from './academic-publication-common.dto';

/** Publish one approved version to its exact audience (BP-GRADE-PUBLISH-001). */
export class AcademicPublicationPublishGradeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: GRADE_PUBLICATION_AUDIENCES })
  @IsIn(GRADE_PUBLICATION_AUDIENCES)
  audience!: (typeof GRADE_PUBLICATION_AUDIENCES)[number];
}

/** Append a reasoned correction of a published version (BP-GRADE-CORRECT-001). */
export class AcademicPublicationCorrectGradeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ example: '47', description: 'Corrected decimal score' })
  @IsString()
  @Matches(ACADEMIC_DECIMAL_PATTERN)
  value!: string;

  @ApiProperty({ minLength: 1, maxLength: ACADEMIC_REASON_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  reason!: string;
}

/** Withdraw one published version from the current projection (BP-GRADE-WITHDRAW-001). */
export class AcademicPublicationWithdrawGradeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: ACADEMIC_REASON_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  reason!: string;

  @ApiProperty({
    minLength: 1,
    maxLength: ACADEMIC_REASON_MAX,
    description: 'Staff-facing withdrawal notice text',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(ACADEMIC_REASON_MAX)
  notice!: string;
}
