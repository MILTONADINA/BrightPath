import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export const APPEAL_RESOLUTIONS = ['CONFIRMED', 'REFERRED'] as const;

/**
 * BP-APPLICATION-APPEAL-001 filing body (FR-011). The appeal is filed against the
 * decision named in the path; `reason` is the minimum stated ground.
 */
export class FileAppealDto {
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

  @ApiProperty({ maxLength: 500, description: 'Stated ground for the appeal' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

/**
 * BP-APPLICATION-APPEAL-001 resolution body (FR-011). `CONFIRMED` keeps the
 * original decision; `REFERRED` sends the matter to a new, separate decision.
 * Neither value admits or rejects anyone by itself.
 */
export class ResolveAppealDto {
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
    enum: APPEAL_RESOLUTIONS,
    description: 'Closed resolution of the appeal',
  })
  @IsIn(APPEAL_RESOLUTIONS)
  resolution!: (typeof APPEAL_RESOLUTIONS)[number];

  @ApiProperty({
    maxLength: 500,
    description: 'Versioned reason for the resolution',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
