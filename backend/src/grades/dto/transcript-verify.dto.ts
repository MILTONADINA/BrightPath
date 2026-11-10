import {
  IsBase64,
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TRANSCRIPT_MAX_DOCUMENT_BYTES } from '../transcript-signature.helper';

/**
 * FR-012 (BP-BLUEPRINT-0585-001): the exact document bytes (base64, at most 10 MiB) plus
 * the claimed issuer, algorithm and key version. The algorithm is a closed set; any other
 * value is refused at validation.
 */
export class VerifyTranscriptDto {
  @ApiProperty({
    maxLength: 100,
    description: 'Claimed transcript issuer identifier',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  issuer_id!: string;

  @ApiProperty({ minimum: 1, description: 'Claimed issuer key version' })
  @IsInt()
  @Min(1)
  @Max(1000000)
  key_version!: number;

  @ApiProperty({
    enum: ['ed25519'],
    description: 'Claimed signature algorithm',
  })
  @IsIn(['ed25519'])
  algorithm!: 'ed25519';

  @ApiProperty({
    description:
      'Exact document bytes, base64 (at most 10 MiB decoded). Digest is computed server-side.',
  })
  @IsBase64()
  @MaxLength(Math.ceil((TRANSCRIPT_MAX_DOCUMENT_BYTES * 4) / 3) + 4)
  document_base64!: string;

  @ApiProperty({
    description: 'Detached Ed25519 signature over the exact bytes, base64',
  })
  @IsBase64()
  @MaxLength(128)
  signature_base64!: string;
}
