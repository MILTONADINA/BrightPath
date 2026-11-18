import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * FR-007 (BP-BLUEPRINT-0753-001): a custody handover names the exact asset, the
 * base custody version the caller observed, and the source and destination
 * school leaves. The acting user must hold the asset capability at both leaves.
 * Unknown fields (including any ownership or value field) are refused by the
 * global ValidationPipe (forbidNonWhitelisted).
 */
export class CustodyHandoverDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable operation id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  assetId!: string;

  @ApiProperty({
    example: 1,
    description: 'Custody version the caller observed',
  })
  @IsInt()
  @Min(1)
  @Max(2147483000)
  baseCustodyVersion!: number;

  @ApiProperty({ format: 'uuid', description: 'Releasing school leaf' })
  @IsUUID()
  sourceOrganizationId!: string;

  @ApiProperty({ format: 'uuid', description: 'Receiving school leaf' })
  @IsUUID()
  destinationOrganizationId!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Receiving principal (profile id)',
  })
  @IsOptional()
  @IsUUID()
  receiverRef?: string;

  @ApiPropertyOptional({
    description: 'Reservation reference, if any',
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  reservationId?: string;
}
