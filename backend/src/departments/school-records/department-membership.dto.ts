import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { SchoolRecordDraftDto } from './school-record.dto';

export class DepartmentMembershipDraftDto extends SchoolRecordDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  department_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_primary?: boolean;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role_in_dept?: string;
}
