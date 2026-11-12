import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import {
  CONDUCT_OBLIGATION_KINDS,
  type ConductObligationKind,
} from '../conduct/conduct-outcome-obligation.policy';

/**
 * FR-007 / US-60.5: link a separate support or money obligation to an approved
 * outcome. The body carries no amount, currency, fine or sanction field: fines
 * are never accepted on conduct routes, and the global ValidationPipe
 * (whitelist + forbidNonWhitelisted) refuses any such field with 400.
 */
export class ConductOutcomeObligationCreateDto {
  @ApiProperty({
    description: 'Stable client intent id; a replay yields one link',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    enum: CONDUCT_OBLIGATION_KINDS,
    description: "'financial' is disabled and refused before any write",
  })
  @IsIn(CONDUCT_OBLIGATION_KINDS)
  obligation_kind!: ConductObligationKind;

  @ApiProperty({
    description:
      'The linked record: a counseling session id for a support obligation',
    format: 'uuid',
  })
  @IsUUID()
  linked_record_id!: string;

  @ApiProperty({ description: 'Reason for the linked obligation', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class ConductOutcomeObligationDto {
  @ApiProperty({ format: 'uuid' })
  obligation_id!: string;

  @ApiProperty({ format: 'uuid' })
  outcome_id!: string;

  @ApiProperty({ enum: CONDUCT_OBLIGATION_KINDS })
  obligation_kind!: string;

  @ApiProperty({ format: 'uuid' })
  linked_record_id!: string;

  @ApiProperty({ format: 'uuid' })
  approved_by!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ description: 'True when an identical intent was replayed' })
  replayed!: boolean;
}
