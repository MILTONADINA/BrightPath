import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const ADMISSIONS_OFFER_RESPONSES = [
  'ACCEPTED',
  'DECLINED',
  'WITHDRAWN',
] as const;

export type AdmissionsOfferResponseKind =
  (typeof ADMISSIONS_OFFER_RESPONSES)[number];

/**
 * BP-OFFER-RESPOND-001 body. `offer_version` is the version the respondent read;
 * a response to any other version is refused as a stale base, so a superseded
 * offer can never be accepted by mistake. The respondent identity comes from the
 * authenticated principal and the respondent-authority port, never from the body.
 */
export class AdmissionsRespondOfferDto {
  @ApiProperty({
    maxLength: 120,
    description: 'Client-generated stable intent identifier for replay',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School leaf organization id' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    enum: ADMISSIONS_OFFER_RESPONSES,
    description: 'Response to the current offer',
  })
  @IsIn(ADMISSIONS_OFFER_RESPONSES)
  response!: AdmissionsOfferResponseKind;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Offer version the respondent read',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  offer_version!: number;
}

/** BP-OFFER-RESPOND-001 2xx body: the one recorded response of the offer. */
export class AdmissionsOfferResponseViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  offer_id!: string;

  @ApiProperty({ format: 'uuid' })
  application_id!: string;

  @ApiProperty({ enum: ADMISSIONS_OFFER_RESPONSES })
  response!: AdmissionsOfferResponseKind;

  @ApiProperty({ minimum: 1 })
  offer_version!: number;

  @ApiProperty({ enum: ['APPLICANT', 'REPRESENTATIVE'] })
  authority_basis!: string;

  @ApiProperty({
    enum: ['HELD_FOR_ACCEPTANCE', 'RELEASED', 'NONE'],
    description:
      'Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held',
  })
  capacity_outcome!: string;

  @ApiProperty({ maxLength: 120 })
  intent_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;
}
