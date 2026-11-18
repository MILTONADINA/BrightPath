import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { RESTRICTION_EXCEPTION_KINDS } from '../rights-fulfilment.helper';

export class PrivacyRestrictionExceptionDto {
  @ApiProperty({ enum: RESTRICTION_EXCEPTION_KINDS })
  @IsIn(RESTRICTION_EXCEPTION_KINDS)
  kind!: (typeof RESTRICTION_EXCEPTION_KINDS)[number];

  @ApiProperty({
    maxLength: 200,
    description: 'Independent authority reference for the exception',
  })
  @IsString()
  @Length(1, 200)
  ref!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'The one operation the exception admits',
  })
  @IsString()
  @Length(1, 100)
  operation!: string;
}

export class PrivacyApplyRestrictionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Rights case this restriction fulfils',
  })
  @IsOptional()
  @IsUUID()
  case_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_ref!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  purpose!: string;

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  data_classes!: string[];

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Effective boundary; defaults to now',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  effective_from?: string;

  @ApiPropertyOptional({ type: [PrivacyRestrictionExceptionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PrivacyRestrictionExceptionDto)
  exceptions?: PrivacyRestrictionExceptionDto[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class PrivacyLiftRestrictionDto {
  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_version!: number;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

export class PrivacyListRestrictionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_ref?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  active_only?: boolean;
}

export class PrivacyCheckRestrictionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_ref!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  operation!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Length(1, 100)
  purpose!: string;

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  data_classes!: string[];
}

export class PrivacyRestrictionCheckResultDto {
  @ApiProperty()
  proceed!: boolean;
}
