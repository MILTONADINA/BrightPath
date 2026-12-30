import { ApiProperty } from '@nestjs/swagger';

export class RecordBoundariesMessageExclusionCountsDto {
  @ApiProperty({ description: 'Guardians without a receiving account' })
  no_account!: number;

  @ApiProperty({
    description: 'Guardians without a parent role in this school',
  })
  no_parent_role_in_school!: number;

  @ApiProperty({
    description: 'Guardians linked only through a learner of another school',
  })
  cross_school_learner!: number;
}

/** An accepted message and its durable audience (202 body of every send). */
export class RecordBoundariesMessageSnapshotDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['class', 'direct', 'group'] })
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  class_id!: string | null;

  @ApiProperty({ description: 'Server-derived purpose' })
  purpose!: string;

  @ApiProperty({ enum: ['accepted', 'dispatching', 'complete'] })
  dispatch_state!: string;

  @ApiProperty({
    description: 'Candidates found when the audience was derived',
  })
  estimated_count!: number;

  @ApiProperty({ description: 'Candidates excluded at derivation' })
  excluded_count!: number;

  @ApiProperty({ description: 'Recipients committed in the durable audience' })
  committed_count!: number;

  @ApiProperty({ type: RecordBoundariesMessageExclusionCountsDto })
  exclusion_counts!: RecordBoundariesMessageExclusionCountsDto;

  @ApiProperty({ type: [String], format: 'uuid' })
  attachment_file_ids!: string[];

  @ApiProperty({ format: 'date-time' })
  accepted_at!: string;
}

/**
 * One recipient/channel operation. Snapshot authorization, effect-time
 * dispatch, provider delivery and authenticated read are separate fields.
 */
export class RecordBoundariesMessageRecipientOperationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  recipient_user_id!: string;

  @ApiProperty({ enum: ['in_app'] })
  channel!: string;

  @ApiProperty({ enum: ['authorized'] })
  authorization_outcome!: string;

  @ApiProperty({ enum: ['pending', 'claimed', 'dispatched', 'withheld'] })
  dispatch_state!: string;

  @ApiProperty({
    enum: ['relationship_revoked', 'sender_authority_revoked'],
    nullable: true,
    type: String,
  })
  withheld_reason!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  dispatched_at!: string | null;

  @ApiProperty({
    enum: ['not_requested', 'accepted', 'delivered', 'failed', 'indeterminate'],
  })
  provider_state!: string;

  @ApiProperty({ enum: ['unread', 'read'] })
  read_state!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  read_at!: string | null;
}

export class RecordBoundariesMessageOperationPageDto {
  @ApiProperty({ type: RecordBoundariesMessageSnapshotDto })
  snapshot!: RecordBoundariesMessageSnapshotDto;

  @ApiProperty({ type: [RecordBoundariesMessageRecipientOperationDto] })
  items!: RecordBoundariesMessageRecipientOperationDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}

/** What a current recipient sees. Never carries a count of hidden items. */
export class RecordBoundariesMessageInboxItemDto {
  @ApiProperty({ format: 'uuid' })
  operation_id!: string;

  @ApiProperty({ format: 'uuid' })
  message_id!: string;

  @ApiProperty({ enum: ['class', 'direct', 'group'] })
  kind!: string;

  @ApiProperty({ format: 'uuid' })
  sender_user_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  class_id!: string | null;

  @ApiProperty()
  body!: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  attachment_file_ids!: string[];

  @ApiProperty({ format: 'date-time' })
  dispatched_at!: string;

  @ApiProperty({ enum: ['unread', 'read'] })
  read_state!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  read_at!: string | null;
}

export class RecordBoundariesMessageInboxPageDto {
  @ApiProperty({ type: [RecordBoundariesMessageInboxItemDto] })
  items!: RecordBoundariesMessageInboxItemDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;
}
