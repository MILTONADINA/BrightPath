import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsArray,
  IsInt,
  IsUUID,
  IsIn,
  Min,
  MaxLength,
} from 'class-validator';

const TRIGGERS = ['before_due', 'on_due', 'after_due'];

export class CreateFeeReminderRuleDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiProperty({ enum: TRIGGERS })
  @IsIn(TRIGGERS)
  trigger_type!: string;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(0)
  days_offset!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  message_template_id?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  channels?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

export class UpdateFeeReminderRuleDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ enum: TRIGGERS })
  @IsOptional()
  @IsIn(TRIGGERS)
  trigger_type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  days_offset?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  message_template_id?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  channels?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
