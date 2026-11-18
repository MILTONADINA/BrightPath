import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import {
  LMS_CAPABILITIES,
  type LmsCapability,
} from '../../common/capabilities/lms-content.capabilities';

/** GET /lms/capabilities response: only what the admitted profile enables. */
export class LmsCapabilitiesResponseDto {
  @ApiProperty({ enum: LMS_CAPABILITIES, isArray: true })
  capabilities!: LmsCapability[];
}

/** POST /lms/external-resources/validate body. The URL is parsed, never fetched. */
export class LmsExternalResourceValidateDto {
  @ApiProperty({ minLength: 1, maxLength: 2048 })
  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  external_url!: string;
}

export class LmsExternalResourceValidationDto {
  @ApiProperty()
  accepted!: boolean;

  @ApiProperty({ nullable: true, type: String })
  reason!: string | null;

  @ApiProperty({ nullable: true, type: String })
  normalized_url!: string | null;
}
