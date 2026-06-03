import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

// Query DTO for listing messages
export class CommMessagesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by message type' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({
    description: 'Filter by read status',
    enum: ['read', 'unread'],
  })
  @IsOptional()
  @IsEnum(['read', 'unread'])
  status?: 'read' | 'unread';

  @ApiPropertyOptional({
    description: 'Number of messages to return',
    default: 25,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number;

  @ApiPropertyOptional({ description: 'Offset for pagination', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Transform(({ value }) => parseInt(String(value), 10))
  offset?: number;
}

// DTO for sending a direct message
export class CommCreateMessageDto {
  @ApiProperty({ description: 'Recipient user ID', format: 'uuid' })
  @IsUUID()
  recipient_id!: string;

  @ApiProperty({
    description: 'Message subject',
    example: "Regarding your child's attendance",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  subject!: string;

  @ApiProperty({ description: 'Message body text' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  body!: string;

  @ApiPropertyOptional({
    description: 'Message priority',
    enum: ['low', 'normal', 'high'],
    default: 'normal',
  })
  @IsOptional()
  @IsEnum(['low', 'normal', 'high'])
  priority?: 'low' | 'normal' | 'high';
}

// DTO for updating a message
export class CommUpdateMessageDto {
  @ApiPropertyOptional({ description: 'Updated subject' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;

  @ApiPropertyOptional({ description: 'Updated body text' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  body?: string;
}
