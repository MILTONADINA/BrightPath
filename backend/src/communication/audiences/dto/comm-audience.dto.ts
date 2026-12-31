import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { CommKeysetQueryDto } from '../comm-keyset';
import { OUTBOX_AUDIENCE_LIMIT } from '../../outbox/comm-outbox-rules.helper';

export const COMM_AUDIENCE_PURPOSES = [
  'guardian_messaging',
  'payer_notices',
  'pickup_coordination',
] as const;

export type CommAudiencePurpose = (typeof COMM_AUDIENCE_PURPOSES)[number];

export class DraftCommAudienceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  conversation_id!: string;

  @ApiProperty({ enum: COMM_AUDIENCE_PURPOSES })
  @IsIn(COMM_AUDIENCE_PURPOSES)
  purpose!: CommAudiencePurpose;

  @ApiProperty({ maxLength: 35 })
  @IsString()
  @Matches(/^[A-Za-z0-9-]{1,35}$/)
  locale!: string;

  @ApiProperty({ type: [String], maxItems: OUTBOX_AUDIENCE_LIMIT })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(OUTBOX_AUDIENCE_LIMIT)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  member_relationship_ids!: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  supersedes_audience_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class PublishCommAudienceDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class CommAudienceListQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class CommAudienceDraftResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() series_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() conversation_id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() locale!: string;
  @ApiProperty({ nullable: true, type: String })
  supersedes_audience_id!: string | null;
  @ApiProperty() reason!: string;
  @ApiProperty() created_at!: Date;
}

export class CommAudienceResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() organization_id!: string;
  @ApiProperty() series_id!: string;
  @ApiProperty() version!: number;
  @ApiProperty() draft_id!: string;
  @ApiProperty() sender_principal_id!: string;
  @ApiProperty() published_by!: string;
  @ApiProperty() publish_reason!: string;
  @ApiProperty() conversation_id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() locale!: string;
  @ApiProperty({ nullable: true, type: String })
  supersedes_audience_id!: string | null;
  @ApiProperty() created_at!: Date;
  @ApiProperty({ description: 'False once a later version supersedes it' })
  in_force!: boolean;
}

export class CommAudienceMemberResponseDto {
  @ApiProperty() recipient_relationship_id!: string;
}

export class CommAudienceDraftPageDto {
  @ApiProperty({ type: [CommAudienceDraftResponseDto] })
  items!: CommAudienceDraftResponseDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class CommAudiencePageDto {
  @ApiProperty({ type: [CommAudienceResponseDto] })
  items!: CommAudienceResponseDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class CommAudienceMemberPageDto {
  @ApiProperty({ type: [CommAudienceMemberResponseDto] })
  items!: CommAudienceMemberResponseDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}
