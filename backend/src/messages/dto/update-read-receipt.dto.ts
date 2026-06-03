import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateReadReceiptDto {
  @ApiProperty({
    description:
      'ID of the last message the user has read in this conversation. ' +
      'All messages up to and including this one are marked as read.',
    example: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
  })
  @IsUUID()
  lastReadMessageId!: string;
}
