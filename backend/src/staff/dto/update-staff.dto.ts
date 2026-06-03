import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsBoolean,
  IsDateString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class UpdateStaffDto {
  @ApiPropertyOptional({ description: 'First name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  first_name?: string;

  @ApiPropertyOptional({ description: 'Last name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  last_name?: string;

  @ApiPropertyOptional({ description: 'Email address' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ description: 'Phone number', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ description: 'Job title', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  job_title?: string;

  @ApiPropertyOptional({ description: 'Department ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  department_id?: string;

  @ApiPropertyOptional({
    description: 'Whether the staff member is a teaching staff',
  })
  @IsOptional()
  @IsBoolean()
  is_teaching_staff?: boolean;

  @ApiPropertyOptional({ description: 'Employment status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  employment_status?: string;

  @ApiPropertyOptional({ description: 'Date of joining (ISO string)' })
  @IsOptional()
  @IsDateString()
  date_of_joining?: string;
}
