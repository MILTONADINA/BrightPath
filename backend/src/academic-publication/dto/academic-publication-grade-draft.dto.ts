import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { ACADEMIC_DECIMAL_PATTERN } from './academic-publication-common.dto';

/** Save one learner's grade draft (BP-GRADE-DRAFT-001). */
export class AcademicPublicationSaveGradeDraftDto {
  @ApiProperty({ format: 'uuid', description: 'Stable client intent id' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    nullable: true,
    description:
      'Version the client edited; omitted/null only for the first draft. A stale base is a conflict.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version?: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '42.5',
    description:
      'Decimal score as a string, or null for "not entered". A blank is never zero.',
  })
  @ValidateIf((_o, v) => v !== null)
  @IsString()
  @Matches(ACADEMIC_DECIMAL_PATTERN)
  value!: string | null;

  @ApiProperty({
    example: '100',
    description:
      'Maximum score the client drafted against; a changed scale is a conflict, never rounded.',
  })
  @IsString()
  @Matches(ACADEMIC_DECIMAL_PATTERN)
  drafted_max_value!: string;
}
