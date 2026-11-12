import {
  IsString,
  IsUUID,
  IsOptional,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body for POST /owner/principal-transfer-requests. The owner requests moving a
 * school from its current principal to a new one. tenant_id is NEVER taken from
 * the body — it is derived from the caller's JWT in the service.
 */
export class PrincipalTransferRequestDto {
  @ApiProperty({
    description: 'School (organizations row) the transfer targets',
  })
  @IsUUID()
  schoolId!: string;

  @ApiProperty({ description: 'User id of the principal to transfer TO' })
  @IsUUID()
  requestedPrincipalId!: string;

  @ApiPropertyOptional({
    description: 'User id of the current principal (transfer FROM)',
  })
  @IsOptional()
  @IsUUID()
  currentPrincipalId?: string;

  @ApiPropertyOptional({
    description: 'Reason for the transfer request',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  @ApiPropertyOptional({
    description: 'Effective date (ISO). Defaults to now when omitted.',
  })
  @IsOptional()
  @IsDateString()
  effectiveDate?: string;
}
