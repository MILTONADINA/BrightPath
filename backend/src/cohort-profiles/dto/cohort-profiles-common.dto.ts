import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

/** Stable client intent id bound to one semantic request (INV-CONC-006). */
export const INTENT_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
/** Lower-case slug for profile keys, journeys, signal and label names. */
export const SLUG_PATTERN = /^[a-z][a-z0-9_.-]{0,63}$/;

export class CohortProfilesIntentDto {
  @ApiProperty({
    description: 'Stable intent id; a replay with a different body is refused',
  })
  @IsString()
  @Matches(INTENT_ID_PATTERN)
  intent_id!: string;
}

export class CohortProfilesReferenceDto {
  @ApiProperty({ description: 'Evidence reference (opaque, no personal data)' })
  @IsString()
  @Length(1, 256)
  ref!: string;
}
