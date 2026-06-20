import { IsString, IsOptional, IsIn, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateTicketDto {
  @ApiProperty({ description: 'Ticket title' })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ description: 'Ticket description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Ticket category' })
  @IsString()
  @MaxLength(100)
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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsString()
  @MaxLength(100)
  requested_by?: string;
}
