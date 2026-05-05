import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsArray,
  IsNotEmpty,
  MaxLength,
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
    description: 'Recipient type (role or group)',
    example: 'parents',
  })
  @IsString()
  @IsNotEmpty()
  recipient_type!: string;

  @ApiPropertyOptional({
    description: 'Filter to specific IDs within the recipient type',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  filter_ids?: string[];
}
