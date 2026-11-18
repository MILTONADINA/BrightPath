import { Injectable, BadRequestException, NotFoundException, Logger, Inject, Optional } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  putStorageObject,
  insertOrCompensate,
  type StorageBucket,
} from '../common/storage-object';
import { assertSubmissionFileMutationAllowed } from './assignment-submission-access.helper';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import { createAssignmentFileLocked } from './assignment-file-create.helper';
import { admitAssignmentUpload } from './assignment-file-uploads-admission.helper';
import {
  assertUploadReservation,
  assertUploadedFile,
  safeUploadName,
  type UploadedFileLike,
} from './assignment-file-upload-guards.helper';
import {
  assertFilePurposesEnabled,
  LMS_ASSIGNMENT_FILE_PROFILE,
  LMS_FILE_PROFILE_DISABLED,
  type LmsAssignmentFileProfile,
} from '../lms/lms-assignment-file-profile';

const STORAGE_BUCKET = 'uploads';
export type { UploadedFileLike };

export interface UploadedFileDto {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
}

/** Tenant-derived, server-side multipart ingestion for assignment evidence. */
@Injectable()
export class AssignmentFileUploadsService {
  private readonly logger = new Logger(AssignmentFileUploadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
    // FR-003 / OWNER-FILE-001: files are disabled in the first-school profile.
    @Optional()
    @Inject(LMS_ASSIGNMENT_FILE_PROFILE)
    private readonly fileProfile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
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

  private bucket(): StorageBucket {
    return this.supabase.getClient().storage.from(STORAGE_BUCKET);
  }

  private persist<T>(path: string, insert: () => Promise<T>): Promise<T> {
    return insertOrCompensate(this.bucket(), path, insert, this.logger);
  }

  private async putObject(
    prefix: string,
    file: UploadedFileLike,
  ): Promise<{ path: string; url: string }> {
    const path = `${prefix}/${randomUUID()}-${safeUploadName(file.originalname)}`;
    const url = await putStorageObject(this.bucket(), path, file, this.logger);
    return { path, url };
  }

  /** POST /assignments/:assignmentId/files — attach a file to an assignment. */
  async uploadAssignmentFile(
    userId: string,
    assignmentId: string,
    file?: UploadedFileLike,
    roles: string[] = [],
  ): Promise<UploadedFileDto> {
    // Before any domain read: no object, row or signed capability exists when disabled.
    assertFilePurposesEnabled(this.fileProfile);
    assertUploadedFile(file);
    assertUploadReservation(this.fileProfile, file);
    const tenantId = await this.tenant(userId);
    const assignment = await this.prisma.lms_assignments.findFirst({
      where: { id: assignmentId, tenant_id: tenantId },
      select: {
        id: true,
        created_by: true,
        class_id: true,
        subject_id: true,
      },
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    await assertCanGradeAssignment(this.prisma, {
      tenantId,
      assignment,
      userId,
      roles,
    });
    const held = await this.prisma.assignment_files.count({
      where: { tenant_id: tenantId, assignment_id: assignmentId },
    });
    assertUploadReservation(this.fileProfile, file, held);
    // Feature 79 FR-004: store + record the DETECTED type, never the label.
    const admitted = admitAssignmentUpload(file);
    const type = admitted.mimetype;
    const { path, url } = await this.putObject(
      `${tenantId}/assignments/${assignmentId}`,
      admitted,
    );
    const created = await this.persist(path, () =>
      createAssignmentFileLocked(this.prisma, {
        tenantId,
        assignmentId,
        userId,
        fileName: safeUploadName(file.originalname),
        filePath: path,
        fileSize: file.buffer.length,
        mimeType: type,
      }),
    );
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
   * enumeration disclosure. Staff use the shared grading authorization, which
   * binds plain teachers to assignments they own or teach.
   */
  async uploadSubmissionFile(
    userId: string,
    submissionId: string,
    file?: UploadedFileLike,
    roles: string[] = [],
  ): Promise<UploadedFileDto> {
    assertFilePurposesEnabled(this.fileProfile);
    assertUploadedFile(file);
    assertUploadReservation(this.fileProfile, file);
    const tenantId = await this.tenant(userId);
    await assertSubmissionFileMutationAllowed(this.prisma, {
      tenantId,
      userId,
      roles,
      submissionId,
    });
    const held = await this.prisma.submission_files.count({
      where: { tenant_id: tenantId, submission_id: submissionId },
    });
    assertUploadReservation(this.fileProfile, file, held);
    // Feature 79 FR-004: store + record the DETECTED type, never the label.
    const admitted = admitAssignmentUpload(file);
    const type = admitted.mimetype;
    const { path, url } = await this.putObject(
      `${tenantId}/submissions/${submissionId}`,
      admitted,
    );
    const created = await this.persist(path, () =>
      this.prisma.submission_files.create({
        data: {
          tenant_id: tenantId,
          submission_id: submissionId,
          file_name: safeUploadName(file.originalname),
          file_path: path,
          file_size: file.buffer.length,
          mime_type: type,
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      }),
    );
    return {
      id: created.id,
      name: created.file_name,
      url,
      type: created.mime_type ?? type,
      size: created.file_size ?? file.buffer.length,
    };
  }
}
