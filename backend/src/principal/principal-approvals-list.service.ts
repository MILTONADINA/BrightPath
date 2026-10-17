import { Injectable } from '@nestjs/common';
import { managedLeaves } from '../common/leaf-scope.helper';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  MANAGER_ROLES,
  assertHrAdmitted,
} from '../staff/dto/work-and-leave.dto';
import { requirePrincipalApprovalScope } from './principal-approval-scope.helper';

/** An assessment awaiting principal sign-off. */
export interface PendingAssessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: Date | null;
  is_published: boolean;
  created_at: Date;
  terms: { name: string } | null;
}

/**
 * A staff leave request awaiting approval: the leave category and dates only
 * (FR-012, SC-005). The free-text reason is the requester's and the deciding
 * manager's, never a dashboard widget's.
 */
export interface PendingLeaveRequest {
  id: string;
  start_date: Date;
  end_date: Date;
  leave_type: string;
  reason_category: string | null;
  status: string;
  created_at: Date;
  staff: { profiles: { full_name: string } | null } | null;
}

/** A recent tenant communication for the principal dashboard. */
export interface RecentCommunication {
  id: string;
  subject: string | null;
  channel: string;
  status: string;
  created_at: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * Read-side lists for the principal approvals page and dashboard. Tenant id is
 * resolved from the JWT subject (never request input); every query is
 * tenant-scoped and capped. Missing approval authority fails closed.
 */
@Injectable()
export class PrincipalApprovalsListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
  ) {}

  /** Assessments awaiting sign-off (unpublished, pending/submitted). */
  async pendingAssessments(userId: string): Promise<PendingAssessment[]> {
    const scope = await requirePrincipalApprovalScope(this.prisma, userId);
    const rows = await this.prisma.assessments.findMany({
      where: {
        tenant_id: scope.tenantId,
        ...(scope.tenantWide
          ? {}
          : {
              classes: {
                is: { organization_id: { in: scope.organizationIds } },
              },
            }),
        is_published: false,
        status: { in: ['pending', 'submitted'] },
      },
      select: {
        id: true,
        name: true,
        type: true,
        max_marks: true,
        due_date: true,
        is_published: true,
        created_at: true,
        terms: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({ ...r, terms: r.terms ?? null }));
  }

  /**
   * Staff leave requests awaiting approval, with requester name. Leave is part
   * of the HR family, so the read is absent (a byte-identical 404) unless the
   * server-side `staff.hr.enabled` flag is on for the tenant. It lists only the
   * leaf schools the caller holds a manager role in (a NULL-scope role row
   * grants none, ADR-006 section 5) and carries the category, never the reason.
   */
  async pendingLeaveRequests(userId: string): Promise<PendingLeaveRequest[]> {
    const scope = await requirePrincipalApprovalScope(
      this.prisma,
      userId,
      (tenantId) => assertHrAdmitted(this.flags, tenantId),
    );
    const leaves = [
      ...(await managedLeaves(
        this.prisma,
        scope.tenantId,
        userId,
        MANAGER_ROLES,
      )),
    ];
    const rows = await this.prisma.staff_leave_requests.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: { in: leaves },
        status: 'pending',
        ...(scope.tenantWide
          ? {}
          : {
              staff: {
                is: { organization_id: { in: scope.organizationIds } },
              },
            }),
      },
      select: {
        id: true,
        start_date: true,
        end_date: true,
        leave_type: true,
        reason_category: true,
        status: true,
        created_at: true,
        staff: { select: { profiles: { select: { full_name: true } } } },
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({
      id: r.id,
      start_date: r.start_date,
      end_date: r.end_date,
      leave_type: r.leave_type,
      reason_category: r.reason_category,
      status: r.status ?? 'pending',
      created_at: r.created_at,
      staff: r.staff
        ? {
            profiles: r.staff.profiles
              ? { full_name: r.staff.profiles.full_name ?? '' }
              : null,
          }
        : null,
    }));
  }

  /**
   * Recent tenant communications. The communications table has no `channel` or
   * `metadata` column, so `channel` is derived from `type` and `metadata` is
   * returned as null by contract.
   */
  async recentCommunications(userId: string): Promise<RecentCommunication[]> {
    const scope = await requirePrincipalApprovalScope(this.prisma, userId);
    // Communications carry no organization key. A school-scoped principal
    // cannot safely receive a tenant-wide fallback view.
    if (!scope.tenantWide) return [];
    const rows = await this.prisma.communications.findMany({
      where: { tenant_id: scope.tenantId },
      select: {
        id: true,
        subject: true,
        type: true,
        status: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
      take: 20,
    });
    return rows.map((r) => ({
      id: r.id,
      subject: r.subject ?? null,
      channel: r.type,
      status: r.status ?? '',
      created_at: r.created_at ? r.created_at.toISOString() : null,
      metadata: null,
    }));
  }
}
