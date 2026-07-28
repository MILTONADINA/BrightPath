import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Swagger previously collapsed this required counselor_id payload into the
// disciplinary DTO, whose schema does not require or even expose counselor_id.
export class StudentCreateCounselingSessionDto {
  @ApiProperty({ description: 'Student ID' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Counselor staff ID' })
  @IsUUID()
  counselor_id!: string;

  @ApiProperty({ description: 'Session date (ISO 8601)' })
  @IsDateString()
  session_date!: string;

  @ApiPropertyOptional({ description: 'Type of counseling session' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  session_type?: string;

  @ApiProperty({ description: 'Reason for the session' })
  @IsString()
  @MaxLength(5000)
  reason!: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
