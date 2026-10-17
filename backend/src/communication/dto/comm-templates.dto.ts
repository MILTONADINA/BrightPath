import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** A single default template posted during onboarding. */
export class SetupTemplateDto {
  @ApiProperty() @IsString() @MaxLength(200) name!: string;
  @ApiProperty() @IsString() @MaxLength(100) category!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty() @IsString() @MaxLength(20000) body!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  channel!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  variables!: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_default?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  language?: string;
}

/** Body for POST /communication/templates/defaults. */
export class SetupDefaultTemplatesDto {
  @ApiProperty({ type: [SetupTemplateDto] })
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SetupTemplateDto)
  templates!: SetupTemplateDto[];
}

/**
 * Body for POST /communication/templates (admin creates a single template from
 * the portal Communication Templates page). tenant_id / created_by are taken
 * from the JWT, never the client.
 */
export class CreateCommunicationTemplateDto {
  @ApiProperty() @IsString() @MaxLength(200) template_name!: string;
  @ApiProperty() @IsString() @MaxLength(100) template_type!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject_template?: string | null;

  @ApiProperty() @IsString() @MaxLength(20000) body_template!: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  variables?: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  default_channels!: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean() requires_approval?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() is_active?: boolean;
}
