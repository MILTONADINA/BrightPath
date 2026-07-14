import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { safeContentType } from '../common/safe-content-type';

const STORAGE_BUCKET = 'uploads';
/** 50 MB upload ceiling (DoS guard, matches the documents feature budget). */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Minimal multipart-file shape (avoids a hard @types/multer dependency). */
export interface UploadedFileLike {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

/** Portal contract: AssignmentFile / SubmissionFile = { name, url, type, size }. */
export interface UploadedFileDto {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

/**
 * AssignmentFileUploadsService — server-side multipart ingestion for
 * assignment and submission attachments. Bytes stream into the tenant-scoped
 * `uploads` bucket; metadata persists to `assignment_files` / `submission_files`.
 * Tenant is ALWAYS resolved from the JWT subject, never the request.
 */
@Injectable()
export class AssignmentFileUploadsService {
  private readonly logger = new Logger(AssignmentFileUploadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  private async tenant(userId: string): Promise<string> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return u.tenant_id;
  }

  private assertFile(
    file?: UploadedFileLike,
  ): asserts file is UploadedFileLike {
    if (!file?.buffer) throw new BadRequestException('No file provided');
    if (file.size > MAX_FILE_BYTES || file.buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File exceeds the 50MB limit');
    }
  }

  /** Sanitise a client filename to a safe storage segment. */
  private safeName(name: string): string {
    const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    // Fall back to a stable default when nothing usable (alphanumeric) remains,
    // so an all-illegal name never persists as a run of separators.
    return /[a-zA-Z0-9]/.test(cleaned) ? cleaned : 'file';
  }

  /** Upload the bytes to storage; return the object path + public URL. */
  private async putObject(
    prefix: string,
    file: UploadedFileLike,
  ): Promise<{ path: string; url: string }> {
    const path = `${prefix}/${randomUUID()}-${this.safeName(file.originalname)}`;
    const client = this.supabase.getClient();
    const { error } = await client.storage
      .from(STORAGE_BUCKET)
      .upload(path, file.buffer, {
        // SECURITY: sanitise the STORED Content-Type — `uploads` is served via a
        // public getPublicUrl, so a script-capable type (text/html, svg) would
        // execute inline on the storage origin (stored XSS). safeContentType
        // downgrades those to a non-rendering octet-stream at rest.
        contentType: safeContentType(file.mimetype),
        upsert: false,
      });
    if (error) {
      this.logger.warn(`Storage upload failed for "${path}": ${error.message}`);
      throw new InternalServerErrorException(
        'Failed to store the uploaded file',
      );
    }
    const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path);
    return { path, url: data.publicUrl };
  }

  /** POST /assignments/:assignmentId/files — attach a file to an assignment. */
  async uploadAssignmentFile(
    userId: string,
    assignmentId: string,
    file?: UploadedFileLike,
  ): Promise<UploadedFileDto> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    // Persist the SANITISED type so the DB record + read path match the stored
    // object's (downgraded) Content-Type — never the raw client mimetype.
    const type = safeContentType(file.mimetype);
    const { path, url } = await this.putObject(
      `${tenantId}/assignments/${assignmentId}`,
      file,
    );
    const created = await this.prisma.assignment_files.create({
      data: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        file_name: this.safeName(file.originalname),
        file_path: path,
        file_size: file.buffer.length,
        mime_type: type,
        uploaded_by: userId,
      },
      select: { id: true, file_name: true, file_size: true, mime_type: true },
    });
    return {
      id: created.id,
      name: created.file_name,
      url,
      type: created.mime_type ?? type,
      size: created.file_size ?? file.buffer.length,
    };
  }

  /**
   * POST /assignments/submissions/:submissionId/files — attach a file to a
   * submission. IDOR guard: a STUDENT caller may only attach to their OWN
   * submission (the Prisma role bypasses RLS). A mismatch throws 404 to avoid
   * enumeration disclosure; staff callers have no `students` row so the @Roles
   * gate plus tenant-scope governs them.
   */
  async uploadSubmissionFile(
    userId: string,
    submissionId: string,
    file?: UploadedFileLike,
  ): Promise<UploadedFileDto> {
    this.assertFile(file);
    const tenantId = await this.tenant(userId);
    const submission = await this.prisma.assignment_submissions.findFirst({
      where: { id: submissionId, tenant_id: tenantId },
      select: { student_id: true },
    });
    if (!submission) throw new NotFoundException('Submission not found');
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (student && submission.student_id !== student.id) {
      throw new NotFoundException('Submission not found');
    }
    // Persist the SANITISED type so the DB record + read path match the stored
    // object's (downgraded) Content-Type — never the raw client mimetype.
    const type = safeContentType(file.mimetype);
    const { path, url } = await this.putObject(
      `${tenantId}/submissions/${submissionId}`,
      file,
    );
    const created = await this.prisma.submission_files.create({
      data: {
        tenant_id: tenantId,
        submission_id: submissionId,
        file_name: this.safeName(file.originalname),
        file_path: path,
        file_size: file.buffer.length,
        mime_type: type,
      },
      select: { id: true, file_name: true, file_size: true, mime_type: true },
    });
    return {
      id: created.id,
      name: created.file_name,
      url,
      type: created.mime_type ?? type,
      size: created.file_size ?? file.buffer.length,
    };
  }
}
