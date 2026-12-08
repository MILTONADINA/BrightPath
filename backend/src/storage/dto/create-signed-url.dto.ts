import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Request body for POST /api/v1/storage/signed-url.
 *
 * Mints a short-lived signed download URL for an object the caller's tenant is
 * entitled to (a file registered under one of its shared resources). The
 * `bucket` is validated against a server-side allowlist and the `path` is
 * re-verified against the tenant's shared-resource records — the client can
 * never sign an arbitrary object.
 */
export class CreateSignedUrlDto {
  @ApiProperty({
    description: 'Storage bucket name (server-side allowlisted).',
    example: 'shared-resources',
    maxLength: 63,
  })
  @IsString()
  @MaxLength(63)
  bucket!: string;

  @ApiProperty({
    description: 'Object path within the bucket to sign.',
    example: 'tenant-uuid/lesson-plans/term1.pdf',
    maxLength: 1024,
  })
  @IsString()
  @MaxLength(1024)
  path!: string;

  @ApiProperty({
    description: 'Signed-URL lifetime in seconds (1–3600). Defaults to 3600.',
    example: 300,
    minimum: 1,
    maximum: 3600,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3600)
  expiresIn?: number;
}
