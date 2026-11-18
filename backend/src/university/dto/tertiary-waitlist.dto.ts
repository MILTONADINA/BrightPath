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

/** FR-015 / BP-BLUEPRINT-0509-001: place a learner at an explicit rank on an offering's waitlist. */
export class JoinWaitlistDto {
  @ApiProperty({ description: 'Idempotency key for this placement' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Published offering' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    minimum: 1,
    description:
      'Explicit position under the approved priority policy; unique per offering, never assumed first-come',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  rank!: number;
}

/** One released seat yields at most one time-bound offer; nobody is enrolled. */
export class OfferReleasedSeatDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'Registration transition (drop, withdraw or swap) that released the seat',
  })
  @IsUUID()
  release_id!: string;
}

export const WAITLIST_OFFER_DECISIONS = ['accept', 'decline'] as const;
export type WaitlistOfferDecision = (typeof WAITLIST_OFFER_DECISIONS)[number];

/**
 * FR-015 / US-88.7: the offered learner (or a waitlist capability holder) accepts
 * or declines one offer before it expires. Accepting enrols nobody and reserves
 * nothing; enrolment happens only through the add transition. Appeal is not a
 * decision here: no approved appeal policy exists, so that path stays disabled.
 */
export class RespondWaitlistOfferDto {
  @ApiProperty({ description: 'Idempotency key for this response' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'Leaf school of the offer' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: WAITLIST_OFFER_DECISIONS })
  @IsIn(WAITLIST_OFFER_DECISIONS)
  decision!: WaitlistOfferDecision;
}

/** FR-015 / US-88.7 response: what was recorded; nobody is enrolled or reserved. */
export class WaitlistOfferResponseResultDto {
  @ApiProperty({ enum: ['accepted', 'declined'] })
  status!: 'accepted' | 'declined';

  @ApiProperty({ description: 'True when the same intent was answered before' })
  replayed!: boolean;

  @ApiProperty({ format: 'uuid' })
  offer_id!: string;

  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({ format: 'date-time' })
  responded_at!: string;

  @ApiProperty({ format: 'date-time' })
  expires_at!: string;

  @ApiProperty({
    description:
      'Whether the released seat was offered to the next eligible position (decline only); the next learner is never disclosed',
  })
  seat_reoffered!: boolean;

  @ApiProperty({ enum: [false] })
  enrolled!: false;

  @ApiProperty({ enum: [false] })
  reserved!: false;
}
