import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export const ADMISSIONS_LEAD_CHANNELS = [
  'EMAIL',
  'PHONE',
  'SMS',
  'WHATSAPP',
] as const;

export type AdmissionsLeadChannel = (typeof ADMISSIONS_LEAD_CHANNELS)[number];

/**
 * BP-LEAD-CAPTURE-001 public submission (FR-012, FR-013): the minimum fields for one
 * approved contact purpose and channel. There is no tenant, school, account,
 * guardian, payer or marketing field: the school is derived by the server and the
 * submission is never an account, consent or application.
 */
export class AdmissionsLeadSubmitDto {
  @ApiProperty({
    maxLength: 80,
    description: 'Approved contact purpose published in the lead policy',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  purpose!: string;

  @ApiProperty({ enum: ADMISSIONS_LEAD_CHANNELS })
  @IsIn(ADMISSIONS_LEAD_CHANNELS)
  channel!: AdmissionsLeadChannel;

  @ApiProperty({ maxLength: 120, description: 'Name to address the reply to' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  contact_name!: string;

  @ApiProperty({
    maxLength: 254,
    description: 'Address or number for the chosen channel',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(254)
  contact_value!: string;

  @ApiProperty({
    maxLength: 60,
    description: 'Version of the notice the visitor was shown',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  notice_version!: string;

  @ApiProperty({
    description:
      'The visitor declares they are an adult, or a parent or guardian, submitting for themselves or their own child; false is refused',
  })
  @IsBoolean()
  declares_adult_submitter!: boolean;
}

/** The only body a public lead submission ever answers: accepted or not, never why. */
export class AdmissionsLeadAcknowledgementDto {
  @ApiProperty({ enum: [true] })
  accepted!: boolean;
}
