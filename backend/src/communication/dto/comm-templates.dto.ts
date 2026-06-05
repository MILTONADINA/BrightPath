import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty() @IsString() @MaxLength(20000) body!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  channel!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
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
  @ValidateNested({ each: true })
  @Type(() => SetupTemplateDto)
  templates!: SetupTemplateDto[];
}
