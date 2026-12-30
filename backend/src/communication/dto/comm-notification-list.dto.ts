// Feature 53 FR-006 / US-53.2: the response of GET /communication/notifications.
// Only what a notification list shows. No tenant id, recipient id or free-form
// metadata is part of this contract.
import { ApiProperty } from '@nestjs/swagger';

export class CommNotificationItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() message!: string;
  @ApiProperty() type!: string;
  @ApiProperty() read!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt!: Date;
}

/** INV-TRUTH-004: says whether the capped page is the whole list. */
export class CommNotificationPageMetaDto {
  @ApiProperty({ minimum: 0 }) total!: number;
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class CommNotificationListDto {
  @ApiProperty({ type: () => [CommNotificationItemDto] })
  data!: CommNotificationItemDto[];

  @ApiProperty({ type: () => CommNotificationPageMetaDto })
  meta!: CommNotificationPageMetaDto;
}
