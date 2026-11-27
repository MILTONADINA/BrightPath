import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * FR-005: configure (or remove) the late semantics of one approved session
 * policy version. There is no default: when `remove` is false the grace
 * interval and late-state meaning MUST be supplied by the institution.
 */
export class TertiaryConfigureLatePolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Current late-policy version (0 when none)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ description: 'True removes every grace and late semantic' })
  @IsBoolean()
  remove!: boolean;

  @ApiPropertyOptional({ minimum: 0, description: 'Required unless remove' })
  @ValidateIf((o: TertiaryConfigureLatePolicyDto) => !o.remove)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  grace_interval_minutes?: number;

  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Required unless remove',
  })
  @ValidateIf((o: TertiaryConfigureLatePolicyDto) => !o.remove)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  late_state_meaning?: string;

  @ApiPropertyOptional({
    maxLength: 1000,
    description:
      'Institution wording of any aggregate consequence. Recorded only; the platform applies no late-to-absence conversion.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  aggregate_consequence?: string;
}

export class TertiaryLatePolicyViewDto {
  @ApiProperty({ format: 'uuid' }) session_policy_id!: string;
  @ApiProperty({ description: '0 when no late policy was ever configured' })
  version_no!: number;
  @ApiProperty({
    description: 'False means no grace and no late state anywhere',
  })
  late_semantics_active!: boolean;
  @ApiProperty({ nullable: true }) grace_interval_minutes!: number | null;
  @ApiProperty({ type: String, nullable: true }) late_state_meaning!:
    string | null;
  @ApiProperty({ type: String, nullable: true }) aggregate_consequence!:
    string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  supersedes_id!: string | null;
}
