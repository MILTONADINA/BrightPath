import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * FR-008 (BP-BLUEPRINT-0753-001): a request to change an asset's legal owner.
 * The current owner is derived on the server; the body names only the asset,
 * the proposed new owner leaf and the operation id. Ownership fields (owner,
 * legal_owner_organization_id) are not accepted from the client.
 */
export class OwnershipRequestDto {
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
    format: 'uuid',
    description: 'Proposed legal owner school leaf',
  })
  @IsUUID()
  toOrganizationId!: string;

  @ApiPropertyOptional({ description: 'Reason for the change', maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}

/** The independent approval of a pending ownership request. */
export class OwnershipApprovalDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable operation id (idempotency)',
  })
  @IsUUID()
  intent_id!: string;
}
