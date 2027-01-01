import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import {
  CommKeysetPageDto,
  CommKeysetQueryDto,
} from '../audiences/comm-keyset.helper';

/** features/feature-09 FR-023: the school whose audiences are listed. */
export class CommDeskSchoolQueryDto extends CommKeysetQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class CommDeskMessageQueryDto extends CommDeskSchoolQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  audience_ref!: string;
}

export class CommDeskPreviewQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  audience_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  message_ref!: string;
}

export class CommDeskAudienceDto {
  @ApiProperty() id!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() locale!: string;
  @ApiProperty() version!: number;
  @ApiProperty({ type: String, nullable: true })
  conversation_title!: string | null;
  @ApiProperty() member_count!: number;
  @ApiProperty() published_at!: Date;
}

export class CommDeskAudiencePageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommDeskAudienceDto] })
  items!: CommDeskAudienceDto[];
}

export class CommDeskMessageDto {
  @ApiProperty() id!: string;
  @ApiProperty() excerpt!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  written_at!: Date | null;
}

export class CommDeskMessagePageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommDeskMessageDto] })
  items!: CommDeskMessageDto[];
}

export class CommDeskExclusionsDto {
  @ApiProperty() link_not_current!: number;
  @ApiProperty() no_account!: number;
  @ApiProperty() no_sms_consent!: number;
  @ApiProperty() not_in_conversation!: number;
  @ApiProperty() blocked!: number;
  @ApiProperty() opted_out!: number;
  @ApiProperty() same_person!: number;
}

export class CommDeskPreviewDto {
  @ApiProperty({ description: 'The words the send would carry' })
  body!: string;
  @ApiProperty() reviewed_digest!: string;
  @ApiProperty() members!: number;
  @ApiProperty() will_receive!: number;
  @ApiProperty() will_not_receive!: number;
  @ApiProperty({ type: CommDeskExclusionsDto })
  reasons!: CommDeskExclusionsDto;
}

export class CommDeskStateCountsDto {
  @ApiProperty() pending!: number;
  @ApiProperty() accepted!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() suppressed!: number;
  @ApiProperty() indeterminate!: number;
}

export class CommDeskSentDto {
  @ApiProperty({ description: 'The reference the delivery status page takes' })
  dispatch_ref!: string;
  @ApiProperty() purpose!: string;
  @ApiProperty() sent_at!: Date;
  @ApiProperty({ type: CommDeskStateCountsDto })
  recipients!: CommDeskStateCountsDto;
}

export class CommDeskSentPageDto extends CommKeysetPageDto {
  @ApiProperty({ type: [CommDeskSentDto] })
  items!: CommDeskSentDto[];
}
