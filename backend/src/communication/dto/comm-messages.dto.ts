import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsNotEmpty,
  MaxLength,
  IsArray,
  ArrayMaxSize,
} from 'class-validator';
import { Transform } from 'class-transformer';

export enum CommMessageFolder {
  INBOX = 'inbox',
  SENT = 'sent',
  ARCHIVED = 'archived',
}

// One DTO owns the complete query whitelist. Cursor/sort parameters are not
// advertised because this endpoint implements page pagination only.
export class CommMessagesQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 100000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  @Transform(({ value }) => parseInt(String(value), 10))
  page?: number = 1;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number = 25;

  @ApiPropertyOptional({
    description: 'Mailbox folder scoped to the authenticated user',
    enum: CommMessageFolder,
    default: CommMessageFolder.INBOX,
  })
  @IsOptional()
  @IsEnum(CommMessageFolder)
  folder?: CommMessageFolder = CommMessageFolder.INBOX;

  @ApiPropertyOptional({
    description: 'Case-insensitive subject/body search within the mailbox',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

// DTO for sending a direct message
export class CommCreateMessageDto {
  @ApiPropertyOptional({
    description: 'Single recipient user ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  recipient_id?: string;

  @ApiPropertyOptional({
    description: 'Atomic recipient set',
    type: [String],
    maxItems: 100,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  recipients?: string[];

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
