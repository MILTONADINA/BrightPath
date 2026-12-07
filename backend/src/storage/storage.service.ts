import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  CreateSignedUrlDto,
  SIGNED_URL_MAX_TTL_SECONDS,
} from './dto/create-signed-url.dto';
import { type StorageCaller } from './storage-object-scope.helper';
import { resolveStorageReference } from './storage-reference.helper';

/**
 * StorageService — mints short-lived, scoped signed URLs (INV-AUTHZ-055).
 *
 * The caller names a confirmed reservation or shared resource. Its address
 * is read from that row on the server, predicated on the caller's tenant
 * (authenticated principal) AND the schools its route-authorizing role rows
 * hold. A signed URL therefore addresses exactly one server-selected key for
 * one purpose and cannot be steered to another object. All signed URLs carry
 * download disposition, including shared-resource view requests. Foreign scope answers 404.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  /**
   * Throws 403 when the caller holds no school, 404 when the reservation is
   * not a confirmed object the caller's tenant and school hold, and 503 when
   * storage cannot sign. The log line carries no key, bucket or URL.
   */
  async createSignedUrl(
    caller: StorageCaller,
    dto: CreateSignedUrlDto,
  ): Promise<{ signedUrl: string }> {
    const { bucket, path } = await resolveStorageReference(
      this.prisma,
      caller,
      dto,
    );
    const ttl = Math.min(
      Math.max(1, Math.trunc(dto.expiresIn ?? SIGNED_URL_MAX_TTL_SECONDS)),
      SIGNED_URL_MAX_TTL_SECONDS,
    );

    const storage = this.supabase.getClient().storage.from(bucket);
    const { data, error } = await storage.createSignedUrl(path, ttl, {
      download: true,
    });

    if (error || !data?.signedUrl) {
      this.logger.warn(
        `Failed to sign a reservation download URL: ${
          error?.message ?? 'no url returned'
        }`,
      );
      throw new ServiceUnavailableException('Could not sign download URL');
    }
    return { signedUrl: data.signedUrl };
  }
}
