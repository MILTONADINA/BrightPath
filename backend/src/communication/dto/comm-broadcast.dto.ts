import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsArray,
  IsNotEmpty,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

export class CommCreateBroadcastDto {
  @ApiProperty({
    description: 'Broadcast message text',
    example: 'School will close early today at 1pm.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  message!: string;

  @ApiProperty({
    maxLength: 100,
    description: 'Recipient type (role or group)',
    example: 'parents',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipient_type!: string;

  // R10-10: bound the fan-out. resolveRecipients' 'individual' arm returns
  // filter_ids uncapped and the 'role' arm runs `role IN (filter_ids)`; the
  // resolved ids then allocate one delivery promise per recipient in
  // createBulkNotifications. Mirror the sibling CreateBulkNotificationsDto /
  // communications.dto recipients cap (@ArrayMaxSize(100)) to prevent a
  // privileged caller from driving unbounded concurrent delivery or a giant
  // bind-parameter IN(). NOTE: filter_ids is polymorphic — the 'role' arm
  // matches role NAMES while the 'individual' arm matches user UUIDs — so this
  // validates each element as a bounded string (not @IsUUID, which would break
  // role broadcasts), and the resolved ids are re-validated tenant-side.
  @ApiPropertyOptional({
    description: 'Filter to specific IDs within the recipient type',
    type: [String],
    maxItems: 100,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100, { message: 'filter_ids cannot exceed 100 per request' })
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  filter_ids?: string[];
}
