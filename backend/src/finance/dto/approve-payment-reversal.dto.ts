import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ApprovePaymentReversalDto {
  @ApiPropertyOptional({
    description: 'Optional note recorded with the approval',
    example: 'Bank return advice checked against the receipt',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Note cannot exceed 500 characters' })
  note?: string;
}
