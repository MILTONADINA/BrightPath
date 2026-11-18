import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

const BASE64URL = /^[A-Za-z0-9_-]+$/;

export class PasskeyRegistrationOptionsDto {
  @ApiPropertyOptional({ description: 'User-visible label for this passkey' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;
}

export class VerifyPasskeyRegistrationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  ceremonyId!: string;

  @ApiProperty({ description: 'Base64url credential identifier' })
  @IsString()
  @MaxLength(2048)
  @Matches(BASE64URL)
  credentialId!: string;

  @ApiProperty({ description: 'Base64url clientDataJSON' })
  @IsString()
  @MaxLength(16_384)
  @Matches(BASE64URL)
  clientDataJSON!: string;

  @ApiProperty({ description: 'Base64url attestation object' })
  @IsString()
  @MaxLength(262_144)
  @Matches(BASE64URL)
  attestationObject!: string;

  @ApiPropertyOptional({ enum: ['platform', 'cross-platform'] })
  @IsOptional()
  @IsIn(['platform', 'cross-platform'])
  authenticatorAttachment?: 'platform' | 'cross-platform';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8)
  @IsIn(['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb'], {
    each: true,
  })
  transports?: string[];

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  clientExtensionResults?: Record<string, unknown>;
}

export class PasskeyAuthenticationOptionsDto {
  @ApiPropertyOptional({ format: 'email' })
  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  email?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4')
  userId?: string;
}

export class VerifyPasskeyAuthenticationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID('4')
  ceremonyId!: string;

  @ApiProperty({ description: 'Base64url credential identifier' })
  @IsString()
  @MaxLength(2048)
  @Matches(BASE64URL)
  credentialId!: string;

  @ApiProperty({ description: 'Base64url clientDataJSON' })
  @IsString()
  @MaxLength(16_384)
  @Matches(BASE64URL)
  clientDataJSON!: string;

  @ApiProperty({ description: 'Base64url authenticatorData' })
  @IsString()
  @MaxLength(16_384)
  @Matches(BASE64URL)
  authenticatorData!: string;

  @ApiProperty({ description: 'Base64url authenticator signature' })
  @IsString()
  @MaxLength(16_384)
  @Matches(BASE64URL)
  signature!: string;

  @ApiPropertyOptional({ description: 'Base64url WebAuthn user handle' })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(BASE64URL)
  userHandle?: string;

  @ApiPropertyOptional({ enum: ['platform', 'cross-platform'] })
  @IsOptional()
  @IsIn(['platform', 'cross-platform'])
  authenticatorAttachment?: 'platform' | 'cross-platform';

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  clientExtensionResults?: Record<string, unknown>;
}

export class PasskeyRegistrationResultDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty()
  credentialId!: string;

  @ApiPropertyOptional()
  recovered?: boolean;
}

export class PasskeyCredentialDescriptorDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['public-key'] })
  type!: 'public-key';

  @ApiPropertyOptional({ type: [String] })
  transports?: string[];
}

export class PasskeyRelyingPartyDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  id!: string;
}

export class PasskeyUserEntityDto {
  @ApiProperty({ description: 'Opaque base64url WebAuthn user handle' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  displayName!: string;
}

export class PasskeyAlgorithmDto {
  @ApiProperty({ enum: ['public-key'] })
  type!: 'public-key';

  @ApiProperty({ enum: [-7, -257] })
  alg!: number;
}

export class PasskeyAuthenticatorSelectionDto {
  @ApiProperty({ enum: ['required'] })
  residentKey!: 'required';

  @ApiProperty()
  requireResidentKey!: boolean;

  @ApiProperty({ enum: ['required'] })
  userVerification!: 'required';
}

export class PasskeyRegistrationPublicKeyDto {
  @ApiProperty()
  challenge!: string;

  @ApiProperty({ type: PasskeyRelyingPartyDto })
  rp!: PasskeyRelyingPartyDto;

  @ApiProperty({ type: PasskeyUserEntityDto })
  user!: PasskeyUserEntityDto;

  @ApiProperty({ type: [PasskeyAlgorithmDto] })
  pubKeyCredParams!: PasskeyAlgorithmDto[];

  @ApiPropertyOptional({ type: [PasskeyCredentialDescriptorDto] })
  excludeCredentials?: PasskeyCredentialDescriptorDto[];

  @ApiPropertyOptional({ type: PasskeyAuthenticatorSelectionDto })
  authenticatorSelection?: PasskeyAuthenticatorSelectionDto;

  @ApiPropertyOptional()
  timeout?: number;

  @ApiPropertyOptional({ enum: ['none', 'direct', 'enterprise'] })
  attestation?: string;

  @ApiPropertyOptional({
    type: Object,
    description: 'WebAuthn client extension inputs (for example credProps)',
  })
  extensions?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [String], description: 'WebAuthn hints' })
  hints?: string[];
}

export class PasskeyRegistrationCreationOptionsDto {
  @ApiProperty({ type: PasskeyRegistrationPublicKeyDto })
  publicKey!: PasskeyRegistrationPublicKeyDto;
}

export class PasskeyRegistrationOptionsResultDto {
  @ApiProperty({ format: 'uuid' })
  ceremonyId!: string;

  @ApiProperty({ type: PasskeyRegistrationCreationOptionsDto })
  options!: PasskeyRegistrationCreationOptionsDto;
}

export class PasskeyAuthenticationPublicKeyDto {
  @ApiProperty()
  challenge!: string;

  @ApiProperty()
  rpId!: string;

  @ApiProperty({ enum: ['required'] })
  userVerification!: 'required';

  @ApiPropertyOptional()
  timeout?: number;

  @ApiProperty({ type: [PasskeyCredentialDescriptorDto] })
  allowCredentials!: PasskeyCredentialDescriptorDto[];

  @ApiPropertyOptional({
    type: Object,
    description: 'WebAuthn client extension inputs, when any',
  })
  extensions?: Record<string, unknown>;
}

export class PasskeyAuthenticationRequestOptionsDto {
  @ApiProperty({ type: PasskeyAuthenticationPublicKeyDto })
  publicKey!: PasskeyAuthenticationPublicKeyDto;
}

export class PasskeyAuthenticationOptionsResultDto {
  @ApiProperty({ format: 'uuid' })
  ceremonyId!: string;

  @ApiProperty({ type: PasskeyAuthenticationRequestOptionsDto })
  options!: PasskeyAuthenticationRequestOptionsDto;
}

export class PasskeyAuthenticationResultDto {
  @ApiProperty()
  assertionVerified!: boolean;

  @ApiProperty()
  exchangeTokenHash!: string;

  @ApiProperty({ enum: ['magiclink'] })
  exchangeType!: 'magiclink';
}
