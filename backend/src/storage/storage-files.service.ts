import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { safeContentType } from '../common/safe-content-type';
import {
  refuseLegacyDirectUpload,
  selectServerObjectPath,
} from './storage-transfer.helper';
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from './storage-transfer.errors';
import { type StorageCaller } from './storage-object-scope.helper';
import type { StorageReadDto } from './dto/storage-read.dto';
import { resolveStorageReference } from './storage-reference.helper';

/** 50 MB object ceiling (DoS guard, matches the assignment/documents budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Tenant- and school-scoped storage proxy (INV-AUTHZ-055). A download names a
 * confirmed upload reservation; the object key is derived from that row on
 * the server and predicated on the caller's tenant AND authorized schools.
 *
 * Feature 26 FR-012: the legacy client-path upload is disabled (deny by
 * default) because the client chose the path segment and received a public
 * URL. Uploads go through a server-issued reservation, and the confirm path is
 * derived from that reservation by {@link resolveReservedObjectPath}.
 */
@Injectable()
export class StorageFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  private async tenant(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) throw new BadRequestException('No tenant for user');
    return u.tenant_id;
  }

  /**
   * Neutralise a stored (user-controlled) Content-Type for safe download.
   * Delegates to the shared {@link safeContentType} util so every upload/serve
   * path collapses script-capable types identically. Kept as a static method
   * for the existing call sites + spec contract.
   */
  static safeContentType(raw?: string): string {
    return safeContentType(raw);
  }

  /**
   * FR-012: disabled. The caller-chosen bucket/path upload is refused before
   * any byte, tenant lookup or provider call. Kept so the route's contract is
   * explicit and typed rather than silently missing.
   */
  upload(): never {
    return refuseLegacyDirectUpload();
  }

  /**
   * FR-012: derive the object path from the bound upload reservation. The
   * lookup predicates the tenant (from the JWT subject), the reservation id
   * and the requesting principal, and only an unconsumed, unexpired
   * reservation qualifies. A cross-tenant, foreign or stale reservation is
   * indistinguishable from an absent one. A client path that is present and
   * differs is refused; an absent client path is never needed.
   *
   * `file_upload_intents` has no school/organization column today, so the
   * resource predicate is (tenant, intent id, requester); see the g3 notes.
   */
  async resolveReservedObjectPath(
    userId: string,
    intentId: string,
    clientPath?: string | null,
  ): Promise<string> {
    const tenantId = await this.tenant(userId);
    const reservation = await this.prisma.file_upload_intents.findFirst({
      where: {
        id: intentId,
        tenant_id: tenantId,
        requested_by: userId,
        consumed_at: null,
        expires_at: { gt: new Date() },
      },
      select: { path: true },
    });
    if (!reservation) {
      throw new StorageTransferException(
        StorageTransferErrorCode.RESERVATION_NOT_FOUND,
        'No active upload reservation is bound to this caller',
      );
    }
    return selectServerObjectPath({ objectPath: reservation.path }, clientPath);
  }

  /**
   * INV-AUTHZ-055: stream the object behind a confirmed reservation the
   * caller's tenant and school hold. The bucket and key come from that row;
   * any other school's or tenant's object answers like an unknown id.
   */
  async download(
    caller: StorageCaller,
    reference: StorageReadDto | string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const { bucket, path } = await resolveStorageReference(
      this.prisma,
      caller,
      reference,
    );
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(bucket)
      .download(path);
    if (error || !data) {
      throw new NotFoundException('Resource not found');
    }
    // SECURITY (DoS): cap the object size. supabase-js already buffers the body
    // into the returned Blob, so this cannot prevent that first allocation — but
    // it rejects on the Blob's declared size BEFORE the second full-size copy in
    // `Buffer.from(arrayBuffer())` below, halving peak memory and refusing an
    // oversized object cleanly (proxy uploads are 50MB-capped, but a bucket write
    // from another path is not).
    const declaredSize = (data as { size?: number }).size;
    if (typeof declaredSize === 'number' && declaredSize > MAX_FILE_BYTES) {
      throw new BadRequestException('File exceeds the maximum download size');
    }
    const buffer = Buffer.from(await data.arrayBuffer());
    return {
      buffer,
      // SECURITY: the object's stored Content-Type is user-controlled (set from
      // the uploader's file.mimetype). Serving an attacker-supplied text/html
      // (or svg/xhtml/xml) inline on our origin is a stored-XSS vector, so any
      // script-capable type is downgraded to a non-rendering octet-stream. The
      // controller ALSO forces Content-Disposition: attachment + nosniff.
      contentType: StorageFilesService.safeContentType(data.type),
    };
  }
}
