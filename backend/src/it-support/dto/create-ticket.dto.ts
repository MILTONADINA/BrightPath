import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTicketDto {
  @ApiProperty({ description: 'Ticket title' })
  @IsString()
  title!: string;

  @ApiPropertyOptional({ description: 'Ticket description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Ticket category' })
  @IsString()
  category!: string;

  @ApiProperty({
    description: 'Ticket priority level',
    enum: ['low', 'normal', 'high', 'critical'],
  })
  @IsString()
  @IsIn(['low', 'normal', 'high', 'critical'])
  priority!: 'low' | 'normal' | 'high' | 'critical';

  @ApiPropertyOptional({
    description: 'User ID of the requester (defaults to authenticated user)',
  })
  @IsOptional()
  @IsString()
  requested_by?: string;
}
