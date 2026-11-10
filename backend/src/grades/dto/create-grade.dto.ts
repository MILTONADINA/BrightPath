import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BadRequestException,
  ParseArrayPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import {
  IsString,
  IsUUID,
  IsNumber,
  IsOptional,
  Min,
  Max,
  IsInt,
  IsDateString,
  MaxLength,
} from 'class-validator';

/**
 * Hard cap on the number of grade rows accepted by the bulk write endpoints.
 * Mirrors the documented "max 100 per bulk op" rule so a single request cannot
 * fan out into an unbounded createMany / per-row $transaction (DoS).
 */
export const MAX_BULK_GRADES = 100;

export class CreateGradeDto {
  @ApiProperty({ description: 'Tenant ID', format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Assessment ID', format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({
    description: 'Marks obtained',
    example: 85,
    minimum: 0,
    maximum: 9999.99,
    multipleOf: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  // marks_obtained is Decimal(6,2) in the DB — cap at 9999.99 so an oversized
  // value cannot overflow the column (or the generated percentage Decimal(5,2)).
  @Max(9999.99)
  marks_obtained!: number;

  @ApiProperty({
    description: 'Maximum possible marks',
    type: 'integer',
    format: 'int32',
    example: 100,
    minimum: 1,
    maximum: 9999,
  })
  @IsInt()
  // max_marks is an Int divisor for the generated percentage column — Min(1)
  // prevents a divide-by-zero, Max(9999) keeps it within the int range and
  // matches the Decimal(6,2) marks scale.
  @Min(1)
  @Max(9999)
  max_marks!: number;

  @ApiPropertyOptional({
    description: 'Letter grade (e.g., A, B+, C)',
    example: 'A',
    maxLength: 5,
  })
  @IsString()
  @IsOptional()
  // letter_grade is @db.VarChar(5) in the DB (model grades) — cap at 5 so an
  // over-long value is rejected as 400 by the ValidationPipe instead of 500ing
  // at the column. Mirrors the sibling SyncPushGradeDto (@MaxLength(5)).
  @MaxLength(5)
  letter_grade?: string;

  @ApiPropertyOptional({
    description: 'Grade points',
    type: 'integer',
    format: 'int32',
    example: 12,
    minimum: 0,
    maximum: 2147483647,
  })
  @IsInt()
  // Bound to the int4 column range so an oversized value 400s at the
  // ValidationPipe instead of overflowing the points Int column (→ 500),
  // mirroring the marks_obtained/max_marks caps above.
  @Min(0)
  @Max(2147483647)
  @IsOptional()
  points?: number;

  @ApiPropertyOptional({
    description: 'Teacher remarks',
    example: 'Excellent performance',
    maxLength: 2000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  remarks?: string;

  @ApiPropertyOptional({
    description:
      'The grade updated_at the editor last read (base version) when saving an existing grade. A save against a changed or missing grade is refused with 409 GRADE.STALE_BASE_VERSION and nothing is written. Refused on create.',
    format: 'date-time',
  })
  @IsDateString()
  @IsOptional()
  base_version?: string;
}

/**
 * Validation pipe for the grades bulk write endpoints.
 *
 * A top-level array body (`@Body() dtos: CreateGradeDto[]`) is skipped by the
 * global ValidationPipe — NestJS treats the `Array` metatype as a built-in and
 * never runs class-validator on the elements. This pipe restores that contract:
 *  - validates every element against {@link CreateGradeDto}
 *  - strips/rejects unknown fields (whitelist + forbidNonWhitelisted), closing
 *    the mass-assignment hole on the downstream `{...dto}` spreads
 *  - bounds the array to {@link MAX_BULK_GRADES} so the request cannot fan out
 *    into an unbounded createMany / per-row $transaction (DoS)
 *
 * Kept as a top-level array (not wrapped in `{ items: [] }`) so existing portal
 * and Flutter callers that POST a raw array stay compatible.
 */
export class BulkGradesArrayPipe extends ParseArrayPipe {
  constructor() {
    super({
      items: CreateGradeDto,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<CreateGradeDto[]> {
    if (Array.isArray(value) && value.length > MAX_BULK_GRADES) {
      throw new BadRequestException(
        `Bulk grade payload exceeds the ${MAX_BULK_GRADES}-row limit (received ${value.length})`,
      );
    }
    return (await super.transform(value, metadata)) as CreateGradeDto[];
  }
}
