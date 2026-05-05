import { IsString, IsArray, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMessageDto {
  @ApiProperty({ description: 'Message subject line' })
  @IsString()
  subject!: string;

  @ApiProperty({ description: 'Message body content' })
  @IsString()
  body!: string;

  @ApiProperty({
    description: 'Array of recipient identifiers (UUIDs)',
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  recipients!: string[]; // Array of UUIDs for individual recipients

  @ApiProperty({
    description: 'Type of recipient targeting',
    enum: ['individual', 'role', 'class', 'all'],
  })
  @IsString()
  recipient_type!: 'individual' | 'role' | 'class' | 'all';

  @ApiPropertyOptional({
    description: 'Message priority level',
    enum: ['low', 'normal', 'high', 'urgent'],
  })
  @IsOptional()
  @IsString()
  priority?: 'low' | 'normal' | 'high' | 'urgent';
}
