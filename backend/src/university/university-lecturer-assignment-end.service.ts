import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { EndLecturerAssignmentDto } from './dto/tertiary-lecturer-workload.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import {
  auditLecturerAssignment,
  lecturerResult,
  requireLecturerScope,
  runSerializable,
  type LecturerAssignmentResult,
} from './university-lecturer-assignment-common.helper';

/**
 * UniversityLecturerAssignmentEndService — FR-017. Ending sets ended_at once and
 * keeps the row, so the historical workload is never rewritten; a second end of
 * the same assignment is a replay with no write.
 */
@Injectable()
export class UniversityLecturerAssignmentEndService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  end(
    context: UniversityAuthorizationContext,
    dto: EndLecturerAssignmentDto,
  ): Promise<LecturerAssignmentResult> {
    return runSerializable(this.prisma, (tx) => this.endIn(tx, context, dto));
  }

  private async endIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: EndLecturerAssignmentDto,
  ): Promise<LecturerAssignmentResult> {
    requireLecturerScope(context, dto.organization_id);
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_WORKLOAD_ASSIGN',
      dto.organization_id,
      'LECTURER_ASSIGN_AUTHORITY_REFUSED',
    );
    const row = await tx.tertiary_lecturer_assignments.findFirst({
      where: {
        id: dto.assignment_id,
        tenant_id: context.tenantId,
        organization_id: dto.organization_id,
      },
    });
    if (!row) {
      throw new UnprocessableEntityException({
        code: 'LECTURER_ASSIGNMENT_NOT_FOUND',
        message: 'The assignment is not defined in this school',
      });
    }
    if (row.ended_at) return lecturerResult(row, 'already_ended');
    await tx.tertiary_lecturer_assignments.updateMany({
      where: {
        id: row.id,
        tenant_id: context.tenantId,
        organization_id: dto.organization_id,
        ended_at: null,
      },
      data: { ended_at: new Date() },
    });
    await auditLecturerAssignment(
      tx,
      context,
      dto.organization_id,
      'ended',
      row.id,
      {
        intent_id: dto.intent_id,
      },
    );
    return lecturerResult(row, 'ended');
  }
}
