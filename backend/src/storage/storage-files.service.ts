import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

/** Buckets the generic storage proxy may read/write (defence-in-depth). */
const ALLOWED_BUCKETS = new Set<string>(['shared-resources', 'student-photos']);
/** 50 MB upload ceiling (DoS guard, matches the assignment/documents budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

/** Portal storage contract: UploadResult = { publicUrl, path }. */
export interface UploadResult {
  publicUrl: string;
  path: string;
}

/**
 * Generic tenant-scoped storage proxy for the portal's uploadFile/downloadFile
 * (bucket + path). Every object is written UNDER a `${tenantId}/` prefix and a
 * download is refused unless the requested path sits under the caller's own
 * tenant prefix — so one tenant can never read or overwrite another's object.
 * Tenant is ALWAYS resolved from the JWT subject, never the request body.
 */
@Injectable()
export class StorageFilesService {
  private readonly logger = new Logger(StorageFilesService.name);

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

  private assertBucket(bucket: string): void {
    if (!ALLOWED_BUCKETS.has(bucket)) {
      throw new BadRequestException('Unsupported storage bucket');
    }
  }

  /**
   * Reject path traversal. The tenant-prefix guard (`startsWith(${tenantId}/)`)
   * is bypassable by `${tenantId}/../otherTenant/obj`, which URL-normalizes to
   * the other tenant's object before it reaches Supabase (the service-role
   * client bypasses RLS) — a cross-tenant read/write. Reject any `.`/`..`
   * segment or a leading slash so no path can escape its tenant prefix.
   */
  private assertNoTraversal(path: string): void {
    const segments = path.split('/');
    if (
      path.startsWith('/') ||
      segments.some((s) => s === '..' || s === '.' || s === '')
    ) {
      throw new BadRequestException('Invalid path');
    }
  }

  private safeSegment(name: string): string {
    const cleaned = name.replace(/[^a-zA-Z0-9._/-]/g, '_').slice(0, 200);
    return /[a-zA-Z0-9]/.test(cleaned) ? cleaned : 'file';
  }

  /**
   * Sanitise a single-segment FILE NAME (a filename must not carry path
   * structure). Unlike safeSegment this strips '/' too, so an uploaded filename
   * like `z/../../../secret` cannot inject `..` path segments into the object key
   * and escape the tenant prefix (a filename's `..` without any '/' is inert).
   */
  private safeFileName(name: string): string {
    const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    return /[a-zA-Z0-9]/.test(cleaned) ? cleaned : 'file';
  }

  /**
   * Neutralise a stored (user-controlled) Content-Type for safe download. Any
   * type a browser could execute script from when rendered inline — html, xhtml,
   * svg, xml, or anything naming a script MIME — is collapsed to a plain
   * octet-stream so it can never run on our origin.
   */
  static safeContentType(raw?: string): string {
    const type = (raw ?? '').split(';')[0].trim().toLowerCase();
    const DANGEROUS = new Set([
      'text/html',
      'application/xhtml+xml',
      'image/svg+xml',
      'application/xml',
      'text/xml',
      'application/xml-external-parsed-entity',
      'text/xsl',
    ]);
    if (
      !type ||
      DANGEROUS.has(type) ||
      /(script|javascript|ecmascript|html)/.test(type)
    ) {
      return 'application/octet-stream';
    }
    return type;
  }

  async upload(
    userId: string,
    bucket: string,
    path: string,
    file?: UploadedFileLike,
  ): Promise<UploadResult> {
    this.assertBucket(bucket);
    this.assertNoTraversal(path);
    if (!file?.buffer) throw new BadRequestException('No file provided');
    if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File exceeds the 50MB limit');
    }
    const tenantId = await this.tenant(userId);
    // Force the object under the tenant prefix; a fresh uuid avoids overwrite.
    const objectPath = `${tenantId}/${this.safeSegment(path)}/${randomUUID()}-${this.safeFileName(file.originalname)}`;
    const client = this.supabase.getClient();
    // SECURITY: sanitise the STORED Content-Type too, not just the download
    // response. shared-resources is served via a public getPublicUrl(), so a
    // script-capable stored type (text/html, image/svg+xml) would execute inline
    // on the Supabase CDN origin when the returned URL is opened — the same
    // stored-XSS class the download path guards. safeContentType downgrades
    // those to a non-rendering octet-stream at rest.
    const { error } = await client.storage
      .from(bucket)
      .upload(objectPath, file.buffer, {
        contentType: StorageFilesService.safeContentType(file.mimetype),
        upsert: false,
      });
    if (error) {
      this.logger.warn(
        `Storage upload failed for "${objectPath}": ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to store the file');
    }
    const { data } = client.storage.from(bucket).getPublicUrl(objectPath);
    return { publicUrl: data.publicUrl, path: objectPath };
  }

  async download(
    userId: string,
    bucket: string,
    path: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    this.assertBucket(bucket);
    this.assertNoTraversal(path);
    const tenantId = await this.tenant(userId);
    // Only objects under the caller's own tenant prefix are downloadable.
    if (!path.startsWith(`${tenantId}/`)) {
      throw new NotFoundException('Resource not found');
    }
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(bucket)
      .download(path);
    if (error || !data) {
      throw new NotFoundException('Resource not found');
    }
    // SECURITY (DoS): cap the in-memory materialization. download() reads the
    // WHOLE object into a single heap Buffer (below), so an oversized object —
    // proxy uploads are 50MB-capped, but a bucket write from another path is not
    // — would let a handful of concurrent downloads exhaust instance memory.
    // Reject on the Blob's DECLARED size (available without reading the body)
    // BEFORE arrayBuffer() so nothing over the ceiling is ever buffered.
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
