import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCounselingSessionDto {
  @ApiProperty({ description: 'Student ID' })
  @IsString()
  student_id!: string;

  @ApiProperty({ description: 'Counselor user ID' })
  @IsString()
  counselor_id!: string;

  @ApiProperty({ description: 'Session date (ISO 8601)' })
  @IsString()
  session_date!: string;

  @ApiPropertyOptional({ description: 'Type of counseling session' })
  @IsOptional()
  @IsString()
  session_type?: string;

  @ApiProperty({ description: 'Reason for the session' })
  @IsString()
  reason!: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}
