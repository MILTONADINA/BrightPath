import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';

/** BP-ACADEMIC-CALENDAR-001: standalone tenant year, before its first calendar. */
export class AcademicYearCreateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/\S/)
  name!: string;

  @ApiProperty({ format: 'date', example: '2027-01-01' })
  @IsCalendarDate()
  start_date!: string;

  @ApiProperty({ format: 'date', example: '2027-12-31' })
  @IsCalendarDate()
  end_date!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_current?: boolean;
}

export class AcademicYearCreateViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ format: 'date' }) start_date!: string;
  @ApiProperty({ format: 'date' }) end_date!: string;
  @ApiProperty() is_current!: boolean;
}
