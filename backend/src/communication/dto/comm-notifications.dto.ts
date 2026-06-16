import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, ArrayMinSize, ArrayMaxSize } from 'class-validator';

export class MarkNotificationsReadDto {
  @ApiProperty({
    description: 'Notification IDs to mark as read',
    type: [String],
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  // R68-05: bound the batch so a client cannot push an arbitrarily large id
  // list into the mark-read updateMany (abuse / oversized IN clause).
  @ArrayMaxSize(500)
  @IsUUID('4', { each: true })
  ids!: string[];
}
