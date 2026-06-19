import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsObject,
  IsUUID,
  ArrayMaxSize,
  ArrayMinSize,
} from 'class-validator';

/** Body for POST /communication/notifications/update-statuses. */
export class UpdateNotificationStatusesDto {
  @ApiProperty({ description: 'Notification IDs to update', type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @IsUUID('4', { each: true })
  ids!: string[];

  @ApiProperty({
    description:
      'Status fields to merge into each notification (status, sent_at, …)',
  })
  @IsObject()
  statusData!: Record<string, unknown>;
}
