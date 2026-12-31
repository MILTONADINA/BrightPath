import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const ALLOCATION_STATUSES = [
  'allocated',
  'checked_in',
  'checked_out',
  'cancelled',
] as const;

export class CreateHostelDto {
  @ApiProperty({ format: 'uuid', description: 'Leaf school of the hostel' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 50 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  hostel_code!: string;

  @ApiProperty({ maxLength: 255 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  hostel_name!: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  hostel_type?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mess_attached?: boolean;
}

export class AmendHostelDto {
  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  hostel_name?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  hostel_type?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  mess_attached?: boolean;
}

export class AddRoomDto {
  @ApiProperty({ maxLength: 50 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  room_number!: string;

  @ApiProperty({ minimum: 1, maximum: 500 })
  @IsInt()
  @Min(1)
  @Max(500)
  capacity!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(-10)
  @Max(200)
  floor?: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  block?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  room_type?: string;
}

export class TertiaryAllocateBedDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  room_id!: string;

  @ApiProperty({ maxLength: 50, description: 'Stored upper-cased' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  bed_number!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  semester_id?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(DAY)
  @IsDateString({ strict: true })
  stay_starts_on?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(DAY)
  @IsDateString({ strict: true })
  stay_ends_on?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_program_enrollment_id!: string;
}

export class CheckInDto {
  @ApiProperty({ example: '2027-01-11' })
  @Matches(DAY)
  @IsDateString({ strict: true })
  check_in_date!: string;
}

export class CheckOutDto {
  @ApiProperty({ example: '2027-05-28' })
  @Matches(DAY)
  @IsDateString({ strict: true })
  check_out_date!: string;
}

export class AccommodationChargeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  fee_policy_version_id!: string;
}

export class AccommodationPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class AllocationListQueryDto extends AccommodationPageQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  hostel_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  semester_id?: string;

  @ApiPropertyOptional({ enum: ALLOCATION_STATUSES })
  @IsOptional()
  @IsIn(ALLOCATION_STATUSES)
  status?: (typeof ALLOCATION_STATUSES)[number];
}

export class HousingOptionsQueryDto {
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}
