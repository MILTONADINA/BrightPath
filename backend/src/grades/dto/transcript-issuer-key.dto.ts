import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * FR-013 (BP-BLUEPRINT-0585-001): register the next issuer key version. The body carries
 * PUBLIC key material (a `BEGIN PUBLIC KEY` PEM) and an opaque custody reference. A
 * private key cannot be sent: the PEM header is restricted to a public key.
 */
export class RegisterIssuerKeyDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 100, description: 'Transcript issuer identifier' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({
    description:
      'Ed25519 public key in PEM (SubjectPublicKeyInfo). Private keys are refused.',
  })
  @IsString()
  @MaxLength(2000)
  @Matches(/^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----\s*$/)
  public_key_pem!: string;

  @ApiProperty({
    maxLength: 128,
    description:
      'Opaque reference resolved only by the signing operation (for example transcript.issuer.v1). Never key material.',
  })
  @IsString()
  @MaxLength(128)
  @Matches(/^[a-z0-9][a-z0-9_.:-]{0,127}$/)
  custody_ref!: string;
}

/** FR-013: revoke one key version; the reason is kept in the append-only event. */
export class RevokeIssuerKeyDto {
  @ApiProperty({ format: 'uuid', description: 'Client idempotency key' })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ maxLength: 500, description: 'Reason for revocation' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}
