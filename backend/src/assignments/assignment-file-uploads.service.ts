import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { assertSubmissionFileMutationAllowed } from './assignment-submission-access.helper';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import {
  attachAssignmentEvidence,
  attachSubmissionEvidence,
  type AttachedEvidenceView,
} from './assignment-evidence.helper';

export type { AttachedEvidenceView } from './assignment-evidence.helper';

/**
 * INV-STORAGE-006: assignment and submission evidence is attached by the
 * opaque id of the caller's own canonical upload (POST /files/upload-url →
 * PUT → POST /files/confirm), never streamed through here. This service
 * writes no bytes and mints no public URL: it authorizes the business
 * resource first, then binds the USABLE upload to it. Tenant is resolved from
 * the JWT subject, never the client.
 */
@Injectable()
export class AssignmentFileUploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scan: FilesScanService,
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

  /** POST /assignments/:assignmentId/files — attach an uploaded file. */
  async attachAssignmentFile(
    userId: string,
    assignmentId: string,
    fileId: string,
    roles: string[] = [],
  ): Promise<AttachedEvidenceView> {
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
    return attachAssignmentEvidence(this.prisma, this.scan, {
      tenantId,
      userId,
      assignmentId,
      fileId,
    });
  }

  /**
   * POST /assignments/submissions/:submissionId/files — attach an uploaded
   * file to a submission. IDOR guard: a STUDENT caller may only attach to
   * their OWN editable submission (the Prisma role bypasses RLS); a mismatch
   * throws 404 to avoid enumeration disclosure. Staff use the shared grading
   * authorization, which binds plain teachers to assignments they own or
   * teach. Authorization runs before the file is even looked up.
   */
  async attachSubmissionFile(
    userId: string,
    submissionId: string,
    fileId: string,
    roles: string[] = [],
  ): Promise<AttachedEvidenceView> {
    const tenantId = await this.tenant(userId);
    await assertSubmissionFileMutationAllowed(this.prisma, {
      tenantId,
      userId,
      roles,
      submissionId,
    });
    return attachSubmissionEvidence(this.prisma, this.scan, {
      tenantId,
      userId,
      submissionId,
      fileId,
    });
  }
}
