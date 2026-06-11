import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Body for POST /organization/transfer-requests/:id/decide. The deciding
 * tenant is derived from the JWT; the request must belong to that tenant.
 */
export class DecideTransferDto {
  @ApiProperty({ description: 'Whether the transfer is approved' })
  @IsBoolean()
  approved!: boolean;

  @ApiPropertyOptional({ description: 'Optional decision notes' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
