import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsIn,
  IsInt,
  IsObject,
  Min,
  Max,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

export class UpdateAiSettingsDto {
  @ApiPropertyOptional({ description: 'Whether AI features are enabled' })
  @IsOptional()
  enabled?: boolean;

  @ApiPropertyOptional({ description: 'AI model to use', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @ApiPropertyOptional({
    description: 'Additional settings as key-value pairs',
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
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
