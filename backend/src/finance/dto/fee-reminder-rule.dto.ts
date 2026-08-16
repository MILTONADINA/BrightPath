import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsArray,
  ArrayMaxSize,
  IsInt,
  IsUUID,
  IsIn,
  Min,
  MaxLength,
} from 'class-validator';

const TRIGGERS = ['before_due', 'on_due', 'after_due'];
const CHANNELS = ['email', 'sms', 'whatsapp'];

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

  @ApiPropertyOptional({ type: [String], enum: CHANNELS, maxItems: 1 })
  @IsOptional()
  @IsArray()
  // Storage is singular (`reminder_type`), so reject rather than discard extras.
  @ArrayMaxSize(1)
  @IsIn(CHANNELS, { each: true })
  @IsString({ each: true })
  @MaxLength(50, { each: true })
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

  @ApiPropertyOptional({ type: [String], enum: CHANNELS, maxItems: 1 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1)
  @IsIn(CHANNELS, { each: true })
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  channels?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
