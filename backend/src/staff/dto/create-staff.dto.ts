import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateStaffDto {
  @ApiProperty({
    description: 'Full name of the staff member',
    example: 'Jane Doe',
  })
  @IsNotEmpty()
  @IsString()
  fullName!: string;

  @ApiProperty({ description: 'Email address', example: 'jane.doe@school.edu' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({ description: 'Phone number', example: '+254712345678' })
  @IsNotEmpty()
  @IsString()
  phone!: string;

  @ApiPropertyOptional({
    description: 'Staff number / employee ID',
    example: 'STF-001',
  })
  @IsOptional()
  @IsString()
  staffNumber?: string;

  @ApiPropertyOptional({
    description: 'UUID of the department',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiProperty({
    description: 'Date of hire (ISO 8601)',
    example: '2025-01-15',
  })
  @IsNotEmpty()
  @IsDateString()
  hireDate!: string;

  @ApiPropertyOptional({
    description: 'Job designation / title',
    example: 'Senior Teacher',
  })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional({
    description: 'Type of employment',
    example: 'full-time',
  })
  @IsOptional()
  @IsString()
  employeeType?: string;

  @ApiPropertyOptional({
    description: 'Date of birth (ISO 8601)',
    example: '1990-05-20',
  })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ description: 'Gender', example: 'female' })
  @IsOptional()
  @IsString()
  gender?: string;
}
