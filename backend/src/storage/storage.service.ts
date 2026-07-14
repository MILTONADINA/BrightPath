import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';

/** Buckets a signed download URL may be minted for (defence-in-depth). */
const ALLOWED_BUCKETS = new Set<string>(['shared-resources']);

/** Hard cap on signed-URL lifetime (seconds) regardless of the request. */
const MAX_TTL_SECONDS = 3600;
const DEFAULT_TTL_SECONDS = 3600;

/**
 * StorageService — mints short-lived signed download URLs for objects the
 * caller's tenant is entitled to. Every request is (a) bucket-allowlisted and
 * (b) re-verified against the tenant's own non-deleted shared_resources so the
 * client can never sign an arbitrary or cross-tenant object. Tenant is ALWAYS
 * resolved from the JWT (userId), never trusted from the body.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * True when `path` appears in the content.file_paths array of a non-deleted
   * shared_resource owned by `tenantId`. shared_resources has no dedicated
   * file_paths column — the paths live inside the content JSON (see
   * LibraryResourcesService.create), so we match against that.
   */
  private async pathBelongsToTenant(
    tenantId: string,
    path: string,
  ): Promise<boolean> {
    const match = await this.prisma.shared_resources.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        content: { path: ['file_paths'], array_contains: path },
      },
      select: { id: true },
    });
    return match != null;
  }

  /**
   * Mint a signed download URL for `dto.path` in `dto.bucket`. Throws 400 for a
   * disallowed bucket, 404 when the caller has no tenant or the path is not one
   * of the tenant's shared-resource files, and 503 when storage cannot sign.
   */
  async createSignedUrl(
    userId: string,
    dto: CreateSignedUrlDto,
  ): Promise<{ signedUrl: string }> {
    if (!ALLOWED_BUCKETS.has(dto.bucket)) {
      throw new BadRequestException('Unsupported storage bucket');
    }
    const tenantId = await this.tenant(userId);
    if (!tenantId) {
      throw new NotFoundException('Resource not found');
    }
    if (!(await this.pathBelongsToTenant(tenantId, dto.path))) {
      throw new NotFoundException('Resource not found for the requested path');
    }

    const ttl = Math.min(
      Math.max(1, Math.trunc(dto.expiresIn ?? DEFAULT_TTL_SECONDS)),
      MAX_TTL_SECONDS,
    );

    const { data, error } = await this.supabase
      .getClient()
      .storage.from(dto.bucket)
      .createSignedUrl(dto.path, ttl);

    if (error || !data?.signedUrl) {
      this.logger.warn(
        `Failed to sign URL for "${dto.path}" in "${dto.bucket}": ${
          error?.message ?? 'no url returned'
        }`,
      );
      throw new ServiceUnavailableException('Could not sign download URL');
    }
    return { signedUrl: data.signedUrl };
  }
}
