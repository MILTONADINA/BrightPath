import { Injectable } from '@nestjs/common';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  conductCeremonyMandate,
  conductPersonNames,
} from './conduct-authority-mandate.helper';
import type { ConductSafetyAssignmentListQueryDto } from './conduct-safety-assignment-read.dto';

/**
 * Feature 60 FR-023 (PROVISIONAL): the safety and retention assignments of one
 * school, ended ones included, are read only by a person the school has named
 * for safety appointments. The live nomination is the sole authority.
 */
@Injectable()
export class ConductSafetyAssignmentReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly named: NamedApproverService,
  ) {}

  async list(
    reader: { tenantId: string; userId: string },
    organizationId: string,
    query: ConductSafetyAssignmentListQueryDto,
  ) {
    // Refuses a support impersonation session too, with the registered codes.
    await this.named.requireNamedApprover(
      organizationId,
      'conduct.safety_appointments',
      reader.userId,
    );
    const limit = query.limit ?? 20;
    const rows = await this.prisma.conduct_safety_assignments.findMany({
      where: {
        tenant_id: reader.tenantId,
        organization_id: organizationId,
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: {
        id: true,
        organization_id: true,
        user_id: true,
        capability: true,
        granted_by: true,
        granted_at: true,
        revoked_at: true,
        version: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const names = await conductPersonNames(
      this.prisma,
      reader.tenantId,
      page.map((row) => row.user_id),
    );
    const at = new Date();
    const mandate = (
      family: 'conduct.safety_appointments' | 'conduct.retention_appointments',
    ) =>
      conductCeremonyMandate(this.prisma, reader, organizationId, family, at);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => ({
        ...row,
        user_name: names.get(row.user_id) ?? null,
      })),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
      ceremonies: {
        safety: await mandate('conduct.safety_appointments'),
        retention: await mandate('conduct.retention_appointments'),
      },
    };
  }
}
