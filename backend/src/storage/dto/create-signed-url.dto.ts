import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { StorageReadDto } from './storage-read.dto';
import { SIGNED_URL_MAX_TTL_SECONDS } from '../signed-url-lifetime.helper';

/** Lifetime actually granted (seconds); a longer request is clamped to it. */
export { SIGNED_URL_MAX_TTL_SECONDS } from '../signed-url-lifetime.helper';
/** Published request bound, unchanged for wire compatibility (INV-CONTRACT-032). */
const REQUEST_MAX_TTL_SECONDS = 3600;

/**
 * Request body for POST /api/v1/storage/signed-url.
 *
 * INV-AUTHZ-055: the caller names a confirmed reservation or shared resource.
 * The server derives the address from a tenant- and school-scoped row. Legacy
 * bucket/path fields remain deprecated in the schema but are always refused.
 * All signed URLs force download disposition, including shared-resource views.
 */
export class CreateSignedUrlDto extends StorageReadDto {
  @ApiProperty({
    description: `Requested signed-URL lifetime in seconds. The server grants at most ${SIGNED_URL_MAX_TTL_SECONDS} and defaults to that.`,
    example: 120,
    minimum: 1,
    maximum: REQUEST_MAX_TTL_SECONDS,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(REQUEST_MAX_TTL_SECONDS)
  expiresIn?: number;
}
