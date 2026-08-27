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
  Max,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

const TRIGGERS = ['before_due', 'on_due', 'after_due'];
const CHANNELS = ['email', 'sms', 'whatsapp'];

export class FeeReminderRulesQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque continuation cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

export class ToggleFeeReminderRuleDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean()
  enabled!: boolean;
}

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
  // INV-CONTRACT-007 / INV-VERIFY-013: the conditional mapper writes either
  // fee_reminder_rules.days_before_due or days_after_due, both int4. Mirror the
  // established assignment-reminder horizon rather than letting 22003 escape.
  @Max(365)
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
  @Max(365)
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
