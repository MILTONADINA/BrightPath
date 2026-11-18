import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const CORRECTION_KINDS = [
  'EVIDENCE_CHANGED',
  'IDENTITY_MISTAKEN',
] as const;

/**
 * BP-APPLICATION-CORRECT-001 body. `base_version` is the application version the
 * corrector read; a mismatch is a stale base. `correction_kind` is closed to the
 * two corrections the feature names; `reason` is required.
 */
export class CorrectApplicationDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Application version the corrector read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    enum: CORRECTION_KINDS,
    description: 'Closed correction kind',
  })
  @IsIn(CORRECTION_KINDS)
  correction_kind!: (typeof CORRECTION_KINDS)[number];

  @ApiProperty({ maxLength: 500, description: 'Reason for the correction' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
