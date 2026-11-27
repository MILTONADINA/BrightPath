import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CommMessagePersonDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  first_name!: string;

  @ApiProperty()
  last_name!: string;

  @ApiPropertyOptional({ nullable: true })
  photo_url?: string;
}

export class CommMessageRecipientDto extends CommMessagePersonDto {
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  read_at!: string | null;
}

export class CommMessageListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ format: 'uuid' })
  sender_id!: string;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  recipient_id!: string | null;

  @ApiProperty()
  subject!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty({ description: 'Alias of content for legacy history views' })
  body!: string;

  @ApiProperty()
  is_read!: boolean;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  read_at!: string | null;

  @ApiProperty()
  is_archived!: boolean;

  @ApiProperty({ enum: ['read', 'unread'] })
  status!: 'read' | 'unread';

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  parent_message_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  sent_at!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiPropertyOptional({ type: CommMessagePersonDto, nullable: true })
  sender!: CommMessagePersonDto | null;

  @ApiPropertyOptional({ type: CommMessageRecipientDto, nullable: true })
  recipient!: CommMessageRecipientDto | null;

  @ApiProperty({ type: [CommMessageRecipientDto] })
  recipients!: CommMessageRecipientDto[];

  @ApiProperty()
  recipient_count!: number;
}

export class CommMessagePageMetaDto {
  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty({ maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;
}

export class CommMessageListResponseDto {
  @ApiProperty({ type: [CommMessageListItemDto] })
  data!: CommMessageListItemDto[];

  @ApiProperty({ type: CommMessagePageMetaDto })
  meta!: CommMessagePageMetaDto;
}
