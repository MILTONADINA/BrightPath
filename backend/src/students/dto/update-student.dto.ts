import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsDateString,
  Matches,
  MaxLength,
} from 'class-validator';
import { blankLastNameToNull } from '../student-name.helper';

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
  first_name?: string;

  @ApiPropertyOptional({
    description:
      'Last name. A blank value clears it (stored as null); single-part names are valid.',
    type: String,
    maxLength: 100,
    nullable: true,
  })
  @Transform(({ value }: { value: unknown }) => blankLastNameToNull(value))
  @IsOptional()
  @IsString()
  @MaxLength(100)
  last_name?: string | null;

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
