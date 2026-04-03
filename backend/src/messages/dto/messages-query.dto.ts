import {
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class MessagesQueryDto {
  @ApiProperty({
    description: 'Conversation ID to fetch messages for',
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  })
  @IsUUID()
  conversationId!: string;

  @ApiPropertyOptional({
    description:
      'Cursor for pagination — message ID to fetch messages after (older messages). ' +
      'Returns messages created before this message.',
    example: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  })
  @IsOptional()
  @IsString()
  after?: string;

  @ApiPropertyOptional({
    description: 'Number of messages to return (default 50, max 100)',
    example: 50,
    default: 50,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number;
}
