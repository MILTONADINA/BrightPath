import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsIn,
  IsInt,
  IsBoolean,
  Min,
  Max,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

// Fields mirror the persisted `ai_settings` keys read by AiService.getSettings
// (templates_enabled, message_suggestions_enabled, homework_generation_enabled,
// translation_enabled, daily_limit). The global whitelist ValidationPipe strips
// any property not declared here, so these names MUST match the store exactly —
// otherwise a PATCH can never actually flip a toggle.
export class UpdateAiSettingsDto {
  @ApiPropertyOptional({
    description: 'Whether AI message templates are enabled',
  })
  @IsOptional()
  @IsBoolean()
  templates_enabled?: boolean;

  @ApiPropertyOptional({
    description: 'Whether AI message suggestions are enabled',
  })
  @IsOptional()
  @IsBoolean()
  message_suggestions_enabled?: boolean;

  @ApiPropertyOptional({
    description: 'Whether AI homework generation is enabled',
  })
  @IsOptional()
  @IsBoolean()
  homework_generation_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Whether AI translation is enabled' })
  @IsOptional()
  @IsBoolean()
  translation_enabled?: boolean;

  @ApiPropertyOptional({ description: 'Daily AI invocation limit', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  daily_limit?: number;
}

export class SuggestMessageDto {
  @ApiProperty({ description: 'Context for the message', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  context!: string;

  @ApiProperty({
    description: 'Recipient type',
    enum: ['parent', 'student', 'staff'],
  })
  @IsString()
  @IsIn(['parent', 'student', 'staff'])
  recipientType!: 'parent' | 'student' | 'staff';

  @ApiProperty({
    description: 'Message type',
    enum: ['announcement', 'reminder', 'notification', 'feedback'],
  })
  @IsString()
  @IsIn(['announcement', 'reminder', 'notification', 'feedback'])
  messageType!: 'announcement' | 'reminder' | 'notification' | 'feedback';
}

export class GenerateHomeworkDto {
  @ApiProperty({ description: 'Subject name', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  subject!: string;

  @ApiProperty({ description: 'Topic name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  topic!: string;

  @ApiProperty({ description: 'Grade level', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  gradeLevel!: string;

  @ApiProperty({
    description: 'Difficulty level',
    enum: ['easy', 'medium', 'hard'],
  })
  @IsString()
  @IsIn(['easy', 'medium', 'hard'])
  difficulty!: 'easy' | 'medium' | 'hard';

  @ApiPropertyOptional({
    description: 'Number of questions',
    minimum: 1,
    maximum: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  questionCount?: number;
}

export class TranslateTextDto {
  @ApiProperty({ description: 'Text to translate', maxLength: 5000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  text!: string;

  @ApiProperty({ description: 'Source language', enum: ['en', 'fr', 'sw'] })
  @IsString()
  @IsIn(['en', 'fr', 'sw'])
  from!: 'en' | 'fr' | 'sw';

  @ApiProperty({ description: 'Target language', enum: ['en', 'fr', 'sw'] })
  @IsString()
  @IsIn(['en', 'fr', 'sw'])
  to!: 'en' | 'fr' | 'sw';
}
