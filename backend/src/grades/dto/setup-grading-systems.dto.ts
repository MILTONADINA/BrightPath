import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum GradingSystemType {
  PERCENTAGE = 'percentage',
  LETTER = 'letter',
  POINTS = 'points',
}

export class GradingSystemDto {
  @IsEnum(GradingSystemType)
  @IsNotEmpty()
  system_type: GradingSystemType;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @IsBoolean()
  @IsOptional()
  is_default?: boolean;
}

export class SetupGradingSystemsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradingSystemDto)
  grading_systems: GradingSystemDto[];
}
