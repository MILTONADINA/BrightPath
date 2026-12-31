import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';

/** features/feature-09 FR-001 (BP-COMMS-BLOCK-001). Block one other user. */
export class BlockUserDto {
  @ApiProperty({
    description: 'Idempotency key for this block request',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The user to block (the caller is the blocker)',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  blockee_id!: string;
}

/** Lift one of the caller's own blocks, by compare-and-set on its version. */
export class LiftUserBlockDto {
  @ApiProperty({
    description: 'Idempotency key for this lift (FR-026)',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    description: 'Version the caller last read (compare-and-set)',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class UserBlockResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  blocker_id!: string;

  @ApiProperty({ format: 'uuid' })
  blockee_id!: string;

  @ApiProperty({ enum: ['active', 'lifted'] })
  state!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiPropertyOptional({ format: 'date-time' })
  updated_at?: Date;
}
