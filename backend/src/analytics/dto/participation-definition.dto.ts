import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Identifiers compare as the database stores them, so a retry matches. */
const LowerCase = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  );

/** Query selecting the one school of the ceremony (FR-017). */
export class ParticipationDefinitionSchoolQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School of the caller tenant' })
  @IsUUID('all')
  @LowerCase()
  schoolId!: string;
}

export class ParticipationDefinitionPageQueryDto extends ParticipationDefinitionSchoolQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque keyset cursor' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  after?: string;
}

/** Idempotency and the recorded reason and evidence (FR-014). */
export class ParticipationDefinitionEvidenceDto {
  @ApiProperty({ format: 'uuid', description: 'Idempotency key' })
  @IsUUID('all')
  @LowerCase()
  intent_id!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  evidence_provenance!: string;
}

export class CreateParticipationDefinitionDraftDto extends ParticipationDefinitionEvidenceDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  code!: string;

  @ApiProperty({ type: [String], description: 'Permitted raw-count sources' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  inputs!: string[];

  @ApiProperty({ minimum: 1, maximum: 366 })
  @IsInt()
  @Min(1)
  @Max(366)
  window_days!: number;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  formula_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  permitted_use!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  effective_from!: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  effective_to?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Latest approved version this corrects',
  })
  @IsOptional()
  @IsUUID('all')
  @LowerCase()
  base_definition_id?: string;
}
