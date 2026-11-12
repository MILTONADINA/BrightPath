import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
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
