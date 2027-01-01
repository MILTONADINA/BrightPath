import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsObject,
  Matches,
  MaxLength,
  Min,
  IsIn,
} from 'class-validator';
import { IsMinorUnitPricing } from './plan-pricing.validator';

export class CreatePlanTemplateDto {
  @ApiProperty({ description: 'Plan template name' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Template version', default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  version?: number;

  @ApiPropertyOptional({
    description: 'Template status',
    enum: ['draft', 'active', 'archived'],
    default: 'draft',
  })
  @IsOptional()
  @IsString()
  @IsIn(['draft', 'active', 'archived'])
  status?: string;

  @ApiPropertyOptional({ description: 'Feature flags and limits' })
  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Plan parameters' })
  @IsOptional()
  @IsObject()
  parameters?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Pricing configuration' })
  @IsOptional()
  @IsObject()
  @IsMinorUnitPricing()
  pricing?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      'Currency of the amounts. With features it is theirs; a plan priced by seats alone must name it.',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;
}
