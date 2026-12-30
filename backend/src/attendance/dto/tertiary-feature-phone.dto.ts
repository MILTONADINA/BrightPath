import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { TERTIARY_LABEL_PATTERN } from './tertiary-activation-evidence.dto';

/** Path parameter of POST /integrations/:provider/attendance. */
export class TertiaryFeaturePhoneProviderParamDto {
  @ApiProperty({ example: 'sandbox' })
  @IsString()
  @Matches(TERTIARY_LABEL_PATTERN)
  provider!: string;
}

/**
 * The provider-signed JSON message. It is NOT bound as a request body: the
 * adapter authenticates the exact raw bytes first, then the service validates
 * the parsed message against this class (unknown fields are refused).
 */
export class TertiaryFeaturePhoneCheckInDto {
  @ApiProperty({ enum: ['SMS', 'USSD'] })
  @IsIn(['SMS', 'USSD'])
  channel!: 'SMS' | 'USSD';

  @ApiProperty({
    maxLength: 200,
    description: 'Provider message id; unique per provider (replay key)',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  replay_key!: string;

  @ApiProperty({
    maxLength: 200,
    description: 'Provider-tokenised sender; never a raw phone number',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  msisdn_token!: string;

  @ApiProperty({ maxLength: 32 })
  @Matches(/^[A-Za-z0-9]{1,32}$/)
  code!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  session_ref?: string;
}

export class TertiaryFeaturePhoneAckDto {
  @ApiProperty({ description: 'Whether the message was recorded as evidence' })
  admitted!: boolean;
  @ApiProperty({
    description: 'Always false: a feature-phone message never creates presence',
  })
  creates_presence!: false;
}
