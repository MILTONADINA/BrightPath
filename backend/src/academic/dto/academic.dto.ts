import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsBoolean,
  IsInt,
  IsUUID,
  IsNumber,
  MaxLength,
  IsNotEmpty,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============ ACADEMIC YEARS ============

export class CreateAcademicYearDto {
  @ApiProperty({
    description: 'Academic year name',
    example: '2026-2027',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ description: 'Start date', example: '2026-01-15' })
  @IsDateString()
  start_date!: string;

  @ApiProperty({ description: 'End date', example: '2026-12-10' })
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({
    description: 'Whether this is the current academic year',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;

  @ApiProperty({
    description: 'Status of the academic year',
    example: 'active',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  status!: string;
}

export class UpdateAcademicYearDto {
  @ApiPropertyOptional({ description: 'Academic year name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'End date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({
    description: 'Whether this is the current academic year',
  })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;

  @ApiPropertyOptional({
    description: 'Status of the academic year',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

// ============ TERMS ============

export class CreateTermDto {
  // tenant_id is intentionally NOT accepted from the client — the controller
  // stamps it from the caller's JWT (req.user.tenant_id). Accepting it here
  // would let an admin write a term into a foreign tenant (mass-assignment /
  // cross-tenant write).
  @ApiProperty({ description: 'Academic year ID', format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ description: 'Term name', example: 'Term 1', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ description: 'Term number', example: 1 })
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: terms.number is int4; a practical cap
  // rejects an overflow before Prisma turns this create into an opaque 500.
  @Max(100)
  number!: number;

  @ApiProperty({ description: 'Start date', example: '2026-01-15' })
  @IsDateString()
  start_date!: string;

  @ApiProperty({ description: 'End date', example: '2026-04-10' })
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({
    description: 'Whether this is the current term',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;
}

export class UpdateTermDto {
  @ApiPropertyOptional({ description: 'Term name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Term number' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  number?: number;

  @ApiPropertyOptional({ description: 'Start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'End date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Whether this is the current term' })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;
}

// ============ GRADE LEVELS ============

// Qualified so Swagger preserves is_active and the level <= 20 contract instead
// of publishing the classes module's narrower grade-level payload.
export class AcademicCreateGradeLevelDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Grade level name',
    example: 'Grade 1',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    description: 'Grade level code',
    example: 'G1',
    maxLength: 20,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code!: string;

  @ApiProperty({ description: 'Numeric level', example: 1 })
  @IsInt()
  @Min(0)
  @Max(20)
  level!: number;

  @ApiProperty({
    description: 'Education level',
    example: 'primary',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  education_level!: string;

  @ApiPropertyOptional({
    description: 'Whether the grade level is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// Qualified so Swagger preserves is_active and the level bounds on this route
// instead of collapsing the patch into the classes module DTO.
export class AcademicUpdateGradeLevelDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Grade level name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ description: 'Grade level code', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional({ description: 'Numeric level' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  level?: number;

  @ApiPropertyOptional({ description: 'Education level', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  education_level?: string;

  @ApiPropertyOptional({ description: 'Whether the grade level is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// ============ PROGRAMS ============

export class CreateProgramDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiProperty({
    description: 'Program code',
    example: 'BSC-CS',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  program_code!: string;

  @ApiProperty({
    description: 'Program name',
    example: 'BSc Computer Science',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  program_name!: string;

  @ApiProperty({
    description: 'Program type',
    example: 'undergraduate',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  program_type!: string;

  @ApiPropertyOptional({ description: 'Faculty', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  faculty?: string;

  @ApiPropertyOptional({ description: 'Department', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  department?: string;

  @ApiProperty({ description: 'Duration in years', example: 4.0 })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(99.9)
  duration_years!: number;

  @ApiPropertyOptional({ description: 'Total required credit hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  credit_hours_required?: number;

  @ApiPropertyOptional({ description: 'Program description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Admission requirements',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  admission_requirements?: string;

  @ApiPropertyOptional({
    description: 'Whether the program is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class UpdateProgramDto {
  @ApiPropertyOptional({ description: 'Organization ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ description: 'Program code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  program_code?: string;

  @ApiPropertyOptional({ description: 'Program name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  program_name?: string;

  @ApiPropertyOptional({ description: 'Program type', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  program_type?: string;

  @ApiPropertyOptional({ description: 'Faculty', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  faculty?: string;

  @ApiPropertyOptional({ description: 'Department', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  department?: string;

  @ApiPropertyOptional({ description: 'Duration in years' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(99.9)
  duration_years?: number;

  @ApiPropertyOptional({ description: 'Total required credit hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  credit_hours_required?: number;

  @ApiPropertyOptional({ description: 'Program description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Admission requirements',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  admission_requirements?: string;

  @ApiPropertyOptional({ description: 'Whether the program is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// ============ COURSES ============

export class CoursesListQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  program_id?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateCourseDto {
  @ApiProperty({ description: 'Course code', example: 'CS101', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  course_code!: string;

  @ApiProperty({
    description: 'Course name',
    example: 'Introduction to Computer Science',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  course_name!: string;

  @ApiPropertyOptional({ description: 'Course description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ description: 'Credit hours', example: 3 })
  @IsInt()
  @Min(0)
  @Max(1000)
  credit_hours!: number;

  @ApiPropertyOptional({ description: 'Theory hours', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  theory_hours?: number;

  @ApiPropertyOptional({ description: 'Practical hours', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  practical_hours?: number;

  @ApiProperty({ description: 'Course level', example: 1 })
  @IsInt()
  @Min(1)
  @Max(10)
  level!: number;

  @ApiPropertyOptional({
    description: 'Whether the course is an elective',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_elective?: boolean;

  @ApiPropertyOptional({
    description: 'Whether the course is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Program ID to link course to',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  program_id?: string;
}

export class UpdateCourseDto {
  @ApiPropertyOptional({ description: 'Course code', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  course_code?: string;

  @ApiPropertyOptional({ description: 'Course name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  course_name?: string;

  @ApiPropertyOptional({ description: 'Course description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'Credit hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  credit_hours?: number;

  @ApiPropertyOptional({ description: 'Theory hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  theory_hours?: number;

  @ApiPropertyOptional({ description: 'Practical hours' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  practical_hours?: number;

  @ApiPropertyOptional({ description: 'Course level' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  level?: number;

  @ApiPropertyOptional({ description: 'Whether the course is an elective' })
  @IsOptional()
  @IsBoolean()
  is_elective?: boolean;

  @ApiPropertyOptional({ description: 'Whether the course is active' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Program ID to link course to',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  program_id?: string;
}

/** The grade-level list's query and page. */
export { AcademicListPageQueryDto } from './academic-list-page.dto';
export { ApiGradeLevelPageOk } from './grade-level-page.dto';
