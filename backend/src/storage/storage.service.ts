import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { assertResourceReadable } from '../library/library-resource-access.helper';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';

/** Buckets a signed download URL may be minted for (defence-in-depth). */
const ALLOWED_BUCKETS = new Set<string>(['shared-resources']);

/** Hard cap on signed-URL lifetime (seconds) regardless of the request. */
const MAX_TTL_SECONDS = 3600;
const DEFAULT_TTL_SECONDS = 3600;

/** Upper bound on resources examined for one path (oldest first). */
const MAX_CLAIMANTS = 50;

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
   * SECURITY (cross-tenant authorization): the object key MUST sit under the
   * caller's own `${tenantId}/` prefix. pathBelongsToTenant() alone is NOT a
   * sufficient authz gate — it matches against content.file_paths, a
   * CLIENT-CONTROLLED field on shared_resources (LibraryResourcesService.create
   * stores dto.file_paths verbatim with no prefix validation), so a caller could
   * plant ANOTHER tenant's object key in their own resource row and then sign it
   * (confused deputy → cross-tenant read of the service-role-signed object).
   * Every object is stored under `${tenantId}/` (StorageFilesService.upload), so
   * the prefix check is the authoritative cross-tenant boundary — mirroring the
   * sibling /download guard. Also reject any `.`/`..`/empty segment so a path can
   * never normalize out of its tenant prefix.
   */
  private assertOwnPrefix(tenantId: string, path: string): void {
    const segments = path.split('/');
    if (
      !path.startsWith(`${tenantId}/`) ||
      segments.some((s) => s === '..' || s === '.' || s === '')
    ) {
      throw new NotFoundException('Resource not found for the requested path');
    }
  }

  /**
   * True when `path` is claimed by a non-deleted shared_resource of `tenantId`
   * that the CALLER may read. shared_resources has no dedicated file_paths
   * column — the paths live inside the content JSON (see
   * LibraryResourcesService.create), so we match against that. The earliest
   * claimant owns the object, and only the owner's OWN resources (same
   * `created_by`) are considered alongside it: an unreadable oldest draft does
   * not block the same author's later published resource, but a different
   * user (any school of the tenant can list any same-tenant path) re-listing
   * the path never makes it signable, so a sibling school's draft path cannot
   * be laundered through a caller's own resource. Each candidate must pass the
   * library read predicate (assertResourceReadable); assertOwnPrefix remains
   * the cross-tenant gate.
   */
  private async pathReadableByCaller(
    tenantId: string,
    userId: string,
    path: string,
  ): Promise<boolean> {
    const claimants = await this.prisma.shared_resources.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        content: { path: ['file_paths'], array_contains: path },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: MAX_CLAIMANTS,
      select: { id: true, created_by: true },
    });
    const [owner] = claimants;
    if (!owner) return false;
    const candidates = claimants.filter(
      (c) =>
        c.id === owner.id ||
        (owner.created_by !== null && c.created_by === owner.created_by),
    );
    for (const candidate of candidates) {
      try {
        await assertResourceReadable(this.prisma, {
          resourceId: candidate.id,
          tenantId,
          userId,
          now: new Date(),
        });
        return true;
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
      }
    }
    return false;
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
    // Authoritative cross-tenant gate — the object key must live under the
    // caller's own tenant prefix (see assertOwnPrefix). Checked BEFORE the
    // client-controlled file_paths lookup so a planted foreign path is refused.
    this.assertOwnPrefix(tenantId, dto.path);
    if (!(await this.pathReadableByCaller(tenantId, userId, dto.path))) {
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
