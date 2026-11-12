import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCounselingStudentInScope,
  counselingSessionScopeWhere,
} from './counseling-organization-scope.helper';
import { counselingAuditFact } from './counseling-audit-fact.helper';

/**
 * The assignment predicate of the legacy session and welfare routes (FR-007).
 * A session is assigned to the staff member who is its counselor; the caller is
 * that member when a live, tenant-scoped staff row carries their user id. A
 * welfare record has no assignee, so its predicate is the school of its learner
 * within the capability's school scope. Every refusal is existence-hiding.
 */
@Injectable()
export class CounselingLegacyAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Denial audit fact (FR-008): category, scope class and purpose; no id or content. */
  private denied(
    tenantId: string,
    actorId: string,
    resourceType: string,
    scope: string,
  ): void {
    this.audit.log({
      tenantId,
      userId: actorId,
      action: 'READ',
      resourceType,
      changes: counselingAuditFact({
        category: scope === 'session_denied' ? 'session' : 'welfare',
        scope,
        purpose:
          scope === 'session_denied'
            ? 'session.counselor_assignment'
            : 'welfare.school_scope',
      }),
    });
  }

  /** The caller's own staff id; a counselor id naming anyone else is refused. */
  async ownCounselor(
    tenantId: string,
    actorId: string,
    counselorId?: string | null,
  ): Promise<string> {
    const staff = await this.prisma.staff.findFirst({
      where: { tenant_id: tenantId, user_id: actorId, deleted_at: null },
      select: { id: true },
    });
    if (!staff || (counselorId && counselorId !== staff.id)) {
      throw new ForbiddenException(
        'Counseling sessions are assigned to their own counselor.',
      );
    }
    return staff.id;
  }

  /** The session must be assigned to the caller, in a school of the scope. */
  async requireOwnSession(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    actorId: string,
    sessionId: string,
  ): Promise<void> {
    const staff = await this.prisma.staff.findFirst({
      where: { tenant_id: tenantId, user_id: actorId, deleted_at: null },
      select: { id: true },
    });
    const found = staff
      ? await this.prisma.counseling_sessions.findFirst({
          where: {
            ...counselingSessionScopeWhere(tenantId, scope),
            id: sessionId,
            counselor_id: staff.id,
          },
          select: { id: true },
        })
      : null;
    if (!found) {
      this.denied(tenantId, actorId, 'CounselingSession', 'session_denied');
      throw new NotFoundException(`Counseling session ${sessionId} not found`);
    }
  }

  /** The welfare record's learner must belong to a school of the scope. */
  async requireWelfareInScope(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    actorId: string,
    recordId: string,
  ): Promise<void> {
    const record = await this.prisma.welfare_records.findFirst({
      where: { id: recordId, tenant_id: tenantId },
      select: { student_id: true },
    });
    const notFound = new NotFoundException(
      `Welfare record ${recordId} not found`,
    );
    if (!record) {
      this.denied(tenantId, actorId, 'WelfareRecord', 'welfare_denied');
      throw notFound;
    }
    // The learner's own 404 would name the learner; answer as a missing record.
    await assertCounselingStudentInScope(
      this.prisma,
      tenantId,
      record.student_id,
      scope,
    ).catch((err: unknown) => {
      if (err instanceof NotFoundException) {
        this.denied(tenantId, actorId, 'WelfareRecord', 'welfare_denied');
        throw notFound;
      }
      throw err;
    });
  }
}
