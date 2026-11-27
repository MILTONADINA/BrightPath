import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
  PROVIDER_CEREMONIES,
  type ProviderCeremony,
} from '../ceremony-catalogue';

/**
 * Feature 42 provider start/callback DTOs. Every listed ceremony is DISABLED
 * (OWNER-IDENTITY-001): the routes answer 404 RELEASE.OPERATION.DISABLED
 * before any provider call. The DTOs exist so the contract is explicit and a
 * malformed request is a 400, not a silent pass-through.
 */
export class WebCeremonyProviderStartDto {
  @ApiProperty({ enum: PROVIDER_CEREMONIES })
  @IsIn(PROVIDER_CEREMONIES as unknown as string[])
  ceremony!: ProviderCeremony;

  @ApiProperty({ maxLength: 512, description: 'Portal-relative return path.' })
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  redirect!: string;
}

export class WebCeremonyProviderCallbackDto {
  @ApiProperty({ enum: PROVIDER_CEREMONIES })
  @IsIn(PROVIDER_CEREMONIES as unknown as string[])
  ceremony!: ProviderCeremony;

  @ApiProperty({ maxLength: 128 })
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,128}$/)
  state!: string;

  @ApiProperty({ maxLength: 2048 })
  @IsString()
  @MinLength(1)
  @MaxLength(2048)
  code!: string;

  @ApiProperty({ maxLength: 512 })
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  redirect!: string;
}

export class WebCeremonyProviderStartResultDto {
  @ApiProperty({
    description: 'Provider authorization URL (never issued while disabled).',
  })
  authorize_url!: string;
}
