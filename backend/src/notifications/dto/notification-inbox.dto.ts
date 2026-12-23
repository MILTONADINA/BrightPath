import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Response projections of the caller's own notification inbox
 * (features/feature-09, "Phone notification inbox", NI-1). No tenant id, no
 * recipient id and no stored metadata map is ever declared here.
 */

/** The only metadata a client receives: what a native or web router reads. */
export class NotificationRouteDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 200,
    description: 'In-app path',
  })
  route?: string;

  @ApiPropertyOptional({ type: String, maxLength: 40 })
  type?: string;

  @ApiPropertyOptional({ type: String, maxLength: 40 })
  category?: string;

  @ApiPropertyOptional({ type: String, maxLength: 64 })
  id?: string;
}

export class NotificationInboxItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String })
  message!: string;

  @ApiProperty({ type: String, description: 'Severity or content type' })
  type!: string;

  @ApiProperty({ type: String, isArray: true })
  channels!: string[];

  @ApiProperty({ type: Boolean })
  read!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ type: () => NotificationRouteDto })
  data!: NotificationRouteDto;
}

export class NotificationInboxMetaDto {
  @ApiProperty({ type: 'integer' })
  total!: number;

  @ApiProperty({ type: 'integer', maximum: 100 })
  limit!: number;

  @ApiProperty({ type: Boolean })
  hasMore!: boolean;

  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class NotificationInboxPageDto {
  @ApiProperty({
    type: () => NotificationInboxItemDto,
    isArray: true,
    maxItems: 100,
  })
  data!: NotificationInboxItemDto[];

  @ApiProperty({ type: () => NotificationInboxMetaDto })
  meta!: NotificationInboxMetaDto;

  /** INV-VERIFY-202: the list states that it is cursor paged over live rows. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}

export class NotificationUnreadCountDto {
  /** A whole number; published as `number`, as the released contract has it. */
  @ApiProperty({ type: Number })
  count!: number;
}

export class NotificationReadReceiptDto {
  @ApiProperty({ type: Boolean, description: 'The request was handled' })
  success!: boolean;

  @ApiProperty({
    type: Boolean,
    description: "True only when the caller's own notification is now read",
  })
  read!: boolean;
}
