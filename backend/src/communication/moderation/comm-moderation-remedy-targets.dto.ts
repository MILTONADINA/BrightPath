import { ApiProperty } from '@nestjs/swagger';
import { RECIPIENT_LINK_PURPOSES } from '../dto/comm-recipient-link.dto';

/** The remedy kinds a restore target may be listed under (FR-024.c). */
export const COMM_MODERATION_TARGET_KINDS = [
  'participant_access',
  'message_visibility',
  'file_access',
  'recipient_relationship',
] as const;
export type CommModerationTargetKind =
  (typeof COMM_MODERATION_TARGET_KINDS)[number];

export class CommModerationRemedyTargetDto {
  @ApiProperty({ enum: COMM_MODERATION_TARGET_KINDS })
  kind!: CommModerationTargetKind;

  @ApiProperty({
    format: 'uuid',
    description: 'Value of the remedy target_ref',
  })
  target_ref!: string;

  @ApiProperty({
    description: 'A position in the case; never a person or file name',
  })
  label!: string;

  @ApiProperty({
    enum: RECIPIENT_LINK_PURPOSES,
    nullable: true,
    type: String,
    description: 'Set for recipient_relationship only',
  })
  purpose!: (typeof RECIPIENT_LINK_PURPOSES)[number] | null;
}

export class CommModerationRemedyTargetsResponseDto {
  @ApiProperty({ type: [CommModerationRemedyTargetDto] })
  data!: CommModerationRemedyTargetDto[];

  @ApiProperty({
    description: 'False when a source held more than its bound of 100',
  })
  complete!: boolean;
}
