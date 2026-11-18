import {
  IsArray,
  IsString,
  IsNotEmpty,
  ValidateNested,
  IsOptional,
  IsBoolean,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TemplateDto {
  @ApiProperty({ description: 'Template name', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Template category', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  category!: string;

  @ApiPropertyOptional({ description: 'Email subject line', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  subject?: string;

  @ApiProperty({ description: 'Template body content', maxLength: 10000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;

  @ApiProperty({
    maxItems: 10,
    description: 'Communication channels (e.g. email, sms)',
    type: [String],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  @ArrayMaxSize(10)
  channel!: string[];

  @ApiProperty({
    maxItems: 100,
    description: 'Template variable placeholders',
    type: [String],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  @ArrayMaxSize(100)
  variables!: string[];

  @ApiPropertyOptional({ description: 'Whether this is a default template' })
  @IsBoolean()
  @IsOptional()
  is_default?: boolean;

  @ApiPropertyOptional({ description: 'Whether the template is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Template language code', maxLength: 35 })
  @IsString()
  @IsOptional()
  @MaxLength(35)
  language?: string;
}

export class SetupTemplatesDto {
  @ApiProperty({
    maxItems: 100,
    description: 'Array of message templates',
    type: [TemplateDto],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateDto)
  @ArrayMaxSize(100)
  templates!: TemplateDto[];
}
