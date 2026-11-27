import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { WelfareSeverity, WelfareStatus } from './create-welfare-record.dto';

export class WelfareRecordsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 100;

  @ApiPropertyOptional({
    description: 'Last welfare record UUID from the prior page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @IsOptional()
  @IsUUID()
  studentId?: string;

  @IsOptional()
  @IsEnum(WelfareStatus)
  status?: WelfareStatus;

  @IsOptional()
  @IsEnum(WelfareSeverity)
  severity?: WelfareSeverity;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
