import {
  IsArray,
  IsString,
  IsNotEmpty,
  ValidateNested,
  IsOptional,
  IsBoolean,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class TemplateDto {
  @ApiProperty({ description: 'Template name' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Template category' })
  @IsString()
  @IsNotEmpty()
  category!: string;

  @ApiPropertyOptional({ description: 'Email subject line' })
  @IsString()
  @IsOptional()
  subject?: string;

  @ApiProperty({ description: 'Template body content' })
  @IsString()
  @IsNotEmpty()
  body!: string;

  @ApiProperty({
    description: 'Communication channels (e.g. email, sms)',
    type: [String],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  channel!: string[];

  @ApiProperty({
    description: 'Template variable placeholders',
    type: [String],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  variables!: string[];

  @ApiPropertyOptional({ description: 'Whether this is a default template' })
  @IsBoolean()
  @IsOptional()
  is_default?: boolean;

  @ApiPropertyOptional({ description: 'Whether the template is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Template language code' })
  @IsString()
  @IsOptional()
  language?: string;
}

export class SetupTemplatesDto {
  @ApiProperty({
    description: 'Array of message templates',
    type: [TemplateDto],
  })
  @ArrayMaxSize(100)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateDto)
  templates!: TemplateDto[];
}
