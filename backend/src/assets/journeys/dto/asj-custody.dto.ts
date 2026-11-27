import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { AssetJourneyIntentDto } from './asj-common.dto';

/** FR-003: reserve an asset for one recipient at a base custody version. */
export class AssetJourneyReservationDto extends AssetJourneyIntentDto {
  @ApiProperty({ format: 'uuid', description: 'Receiving principal (user id)' })
  @IsUUID()
  recipientId!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Custody version the caller read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseCustodyVersion!: number;
}

/** FR-003: idempotent handover keyed by a client-stable handover id. */
export class AssetJourneyHandoverDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organizationId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable handover id; a retry reuses it',
  })
  @IsUUID()
  handoverId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  reservationId!: string;
}

/** Recipient acknowledgement of a handover. */
export class AssetJourneyAcknowledgementDto extends AssetJourneyIntentDto {}

/** FR-004: revoke, report lost, return or reassign. */
export class AssetJourneyTransitionDto extends AssetJourneyIntentDto {
  @ApiProperty({ enum: ['REVOKE', 'LOST', 'RETURN', 'REASSIGN'] })
  @IsIn(['REVOKE', 'LOST', 'RETURN', 'REASSIGN'])
  kind!: 'REVOKE' | 'LOST' | 'RETURN' | 'REASSIGN';

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  baseCustodyVersion!: number;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'New holder for REASSIGN',
  })
  @IsOptional()
  @IsUUID()
  toHolderId?: string;
}
