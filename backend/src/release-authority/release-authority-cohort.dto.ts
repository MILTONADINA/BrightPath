import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';
import { CONTROL_IDENTIFIER } from './release-authority-control.dto';
import { SHA256_DIGEST } from './release-authority-canonical.helper';
export class ControlCohortChangeDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @Matches(CONTROL_IDENTIFIER)
  actor_ref!: string;

  @ApiProperty({
    maxLength: 65_536,
    description: 'Exact signed cohort-change envelope string.',
  })
  @IsString()
  @Length(2, 65_536)
  document!: string;

  @ApiProperty({
    maxLength: 262_144,
    description:
      'Exact canonical membership bytes whose sha256 is membership_digest.',
  })
  @IsString()
  @Length(2, 262_144)
  membership!: string;

  @ApiProperty({
    pattern: '^sha256:[0-9a-f]{64}$',
    description:
      'Readable cohortChangeIdempotencyKey of this signed document, target and revision; also used for elevation and intent lookup.',
  })
  @IsString()
  @Matches(SHA256_DIGEST)
  intent_id!: string;
}
export class ControlCohortChangeResponseDto {
  @ApiProperty({ enum: ['COMMITTED', 'REPLAYED', 'INDETERMINATE'] })
  outcome!: string;
  @ApiPropertyOptional({ format: 'uuid' })
  effect_id?: string;
  @ApiPropertyOptional({ type: Number })
  generation?: number;
  @ApiPropertyOptional({ type: Number })
  revision?: number;
  @ApiPropertyOptional()
  classification?: string;
  @ApiPropertyOptional()
  evidence_digest?: string;
}
