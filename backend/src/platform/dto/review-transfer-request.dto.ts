import { IsString, IsOptional, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReviewTransferRequestDto {
  @ApiProperty({
    description: 'Action to take on the transfer request',
    enum: ['approve', 'reject'],
  })
  @IsString()
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';

  @ApiPropertyOptional({ description: 'Reason for the decision' })
  @IsOptional()
  @IsString()
  reason?: string;
}
