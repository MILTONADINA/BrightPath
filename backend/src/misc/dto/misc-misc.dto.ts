import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============ HOUSEHOLD STUDENTS ============

export class LinkHouseholdStudentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Student to link to the household',
  })
  @IsUUID()
  studentId!: string;
}

// ============ TVET EQUIPMENT MAINTENANCE ============

export class LogEquipmentMaintenanceDto {
  @ApiProperty({ description: 'Maintenance notes' })
  @IsString()
  @MaxLength(2000)
  notes!: string;
}

export class CreateTvetEquipmentDto {
  @ApiProperty({ description: 'Equipment name' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ description: 'Asset code' })
  @IsString()
  @MaxLength(100)
  asset_code!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Workshop id' })
  @IsOptional()
  @IsUUID()
  workshop_id?: string;

  @ApiPropertyOptional({ description: 'Operational status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class TvetEquipmentQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  workshopId?: string;
}

// ============ COURSE UNIT IMPORT ============

export class CourseUnitImportRowDto {
  @ApiProperty({ description: 'Course code to resolve the unit against' })
  @IsString()
  @MaxLength(50)
  course_code!: string;

  @ApiProperty({ description: 'Unit code' })
  @IsString()
  @MaxLength(50)
  unit_code!: string;

  @ApiProperty({ description: 'Unit name' })
  @IsString()
  @MaxLength(200)
  unit_name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  credits?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  order_number?: number;
}

export class ImportCourseUnitsDto {
  @ApiProperty({ type: [CourseUnitImportRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseUnitImportRowDto)
  units!: CourseUnitImportRowDto[];
}

// ============ AUTH OTP PHONE VERIFICATION ============

export class MarkPhoneVerifiedDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'Verified phone number' })
  @IsString()
  @MaxLength(20)
  phone!: string;
}
