import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import { TertiaryIntentDto } from './tertiary-base.dto';

/**
 * Enrolment request. It deliberately has NO admission_number property: the
 * global whitelist refuses a client-supplied number; the server allocates it.
 */
export class TertiaryEnrolDto extends TertiaryIntentDto {
  @ApiProperty({
    format: 'uuid',
    description: 'An OFFER_ACCEPTED admission case',
  })
  @IsUUID()
  case_id!: string;

  @ApiProperty({ maxLength: 128, description: 'Opaque learner reference' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref!: string;
}

export class TertiaryAllocateIdentifierDto extends TertiaryIntentDto {}
