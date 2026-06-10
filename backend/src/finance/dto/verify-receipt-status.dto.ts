import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/**
 * Mark a payment receipt as verified / rejected. A "receipt" is a row in the
 * `payments` table (it carries the receipt_number). tenant is from the JWT.
 */
export class VerifyReceiptStatusDto {
  @ApiProperty({ description: 'New verification status', example: 'verified' })
  @IsString()
  @MaxLength(50)
  status!: string;

  @ApiPropertyOptional({ description: 'Verification notes' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Verifier user id (audit only)' })
  @IsOptional()
  @IsUUID()
  verifiedBy?: string;
}
