import { IsString, IsOptional, IsIn, IsUUID, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ReviewTransferRequestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Tenant that owns the addressed transfer request',
  })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({
    description: 'Action to take on the transfer request',
    enum: ['approve', 'reject'],
  })
  @IsString()
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';

  @ApiPropertyOptional({
    description: 'Reason for the decision',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
