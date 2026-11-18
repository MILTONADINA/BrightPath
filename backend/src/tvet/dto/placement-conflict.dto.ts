import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length } from 'class-validator';

/** POST /tvet/attachments/:id/conflict-declarations body (feature-92 FR-003). */
export class DeclarePlacementConflictDto {
  @ApiProperty({
    description:
      'Client intent identity; a retry with the same value returns the stored declaration',
    maxLength: 128,
    example: 'intent-placement-conflict-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    description:
      'Actor who has a conflict of interest for this placement; they may not approve it',
    format: 'uuid',
  })
  @IsUUID()
  actor_id!: string;

  @ApiProperty({
    description: 'Reason recorded with the declaration',
    maxLength: 1000,
  })
  @IsString()
  @Length(1, 1000)
  reason!: string;
}
