import { ApiPropertyOptional } from '@nestjs/swagger';
import { HasSinglePartName } from '../../common/ux/single-part-name.decorator';
import {
  IsString,
  IsOptional,
  IsDateString,
  Matches,
  MaxLength,
} from 'class-validator';

// R48-03: this DTO is spread straight into prisma.students.update, so EVERY
// field here must be a real `students` scalar column — otherwise the write
// throws PrismaClientValidationError ("Unknown argument") -> unhandled 500.
// email / phone / address / class_section_id were declared here but the
// students model has NONE of them (contact lives on guardian_*; class
// placement goes through the student_enrollments join table), so any PATCH
// /students/:id carrying them 500'd. They are removed: with the global
// whitelist+forbidNonWhitelisted ValidationPipe a caller that still sends them
// now gets a clean 400, never a 500. (Re-enrolling a student into a class
// section is a separate enrollment operation, not a students-row update.)
export class UpdateStudentDto {
  @ApiPropertyOptional({ description: 'First name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'update',
    given: 'first_name',
    family: 'last_name',
  })
  first_name?: string;

  // FR-016: '' clears the family name (single-part name).
  @ApiPropertyOptional({
    description: 'Last name (may be empty)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @HasSinglePartName({
    mode: 'update',
    given: 'first_name',
    family: 'last_name',
  })
  last_name?: string;

  @ApiPropertyOptional({ description: 'Date of birth (ISO string)' })
  @IsOptional()
  @IsDateString()
  date_of_birth?: string;

  @ApiPropertyOptional({ description: 'Gender', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gender?: string;

  @ApiPropertyOptional({ description: 'Admission number', maxLength: 100 })
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'admission_number must not be blank' })
  @MaxLength(100)
  admission_number?: string;
}
