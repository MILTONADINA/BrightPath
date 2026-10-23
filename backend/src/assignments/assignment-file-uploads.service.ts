import { Injectable, NotFoundException } from '@nestjs/common';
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
 * resource first, then binds the USABLE upload to it. Tenant is the JWT
 * tenant passed by the controller, never the client or a profile lookup.
 */
@Injectable()
export class AssignmentFileUploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scan: FilesScanService,
  ) {}

  /** POST /assignments/:assignmentId/files — attach an uploaded file. */
  async attachAssignmentFile(
    userId: string,
    tenantId: string,
    assignmentId: string,
    fileId: string,
    roles: string[] = [],
  ): Promise<AttachedEvidenceView> {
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
    tenantId: string,
    submissionId: string,
    fileId: string,
    roles: string[] = [],
  ): Promise<AttachedEvidenceView> {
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
