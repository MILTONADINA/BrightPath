import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { maxMarksExactAtResponseEdge } from '../grades/grades-max-exact.helper';
import { requirePrincipalApprovalScope } from './principal-approval-scope.helper';

/** An assessment awaiting principal sign-off. */
export interface PendingAssessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  /** FR-006: exact maximum as a decimal string (response-edge rounding boundary). */
  max_marks_exact: string | null;
  due_date: Date | null;
  is_published: boolean;
  created_at: Date;
  terms: { name: string } | null;
}

/** A staff leave request awaiting approval. */
export interface PendingLeaveRequest {
  id: string;
  start_date: Date;
  end_date: Date;
  leave_type: string;
  reason: string;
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
 * tenant-scoped and capped. No tenant → an honest empty list.
 */
@Injectable()
export class PrincipalApprovalsListService {
  constructor(private readonly prisma: PrismaService) {}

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
        max_marks_exact: true,
        due_date: true,
        is_published: true,
        created_at: true,
        terms: { select: { name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => ({
      ...r,
      max_marks_exact: maxMarksExactAtResponseEdge(r.max_marks_exact),
      terms: r.terms ?? null,
    }));
  }

  /** Staff leave requests awaiting approval, with requester name. */
  async pendingLeaveRequests(userId: string): Promise<PendingLeaveRequest[]> {
    const scope = await requirePrincipalApprovalScope(this.prisma, userId);
    const rows = await this.prisma.staff_leave_requests.findMany({
      where: {
        tenant_id: scope.tenantId,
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
        reason: true,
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
      reason: r.reason,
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
