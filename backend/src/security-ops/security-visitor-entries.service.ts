import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  afterSecurityCursor,
  auditSecurityOperation,
  decodeSecurityCursor,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  expireDueVisitorEntries,
  findVisitorEntry,
  projectVisitorEntry,
  visitorCorrections,
  type VisitorEntryRow,
} from './security-visitor-entries.helper';
import {
  correctVisitor,
  registerVisitor,
} from './security-visitor-entries-write.helper';
import type {
  SecurityOpsCursorQueryDto,
  SecurityOpsVisitorCorrectionDto,
  SecurityOpsVisitorEntryCreateDto,
  SecurityOpsVisitorExitDto,
} from './dto/security-operations.dto';

/**
 * Purpose-limited visitor register (US-33.1; FR-013, FR-014, FR-015).
 *
 * Registering writes ONE entry row plus its `registered` history event and an
 * audit row, nothing else: no user, role, session, invitation or permission,
 * and no physical effect. Exit, expiry and correction append history; the
 * original entry is never rewritten or deleted.
 */
@Injectable()
export class SecurityVisitorEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  async register(
    actor: SecurityActor,
    dto: SecurityOpsVisitorEntryCreateDto,
    now = new Date(),
  ) {
    return registerVisitor(this.prisma, actor, dto, now, (a, e, n) =>
      this.view(a, e, n),
    );
  }

  async exit(
    actor: SecurityActor,
    id: string,
    dto: SecurityOpsVisitorExitDto,
    now = new Date(),
  ) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    };
    await expireDueVisitorEntries(this.prisma, actor, now);
    const entry = await findVisitorEntry(this.prisma, actor, id);
    if (!entry) throw securityRecordNotFound();
    if (entry.exited_at) return this.view(actor, entry, now);
    if (entry.expired_at) {
      throw new DomainException(
        ErrorCode.SECURITY_VISITOR_ENTRY_CLOSED,
        'This entry expired without a confirmed departure; record a correction instead',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.security_visitor_entries.updateMany({
        where: { ...scope, id, exited_at: null, expired_at: null },
        data: { exited_at: now },
      });
      if (res.count !== 1) return;
      await tx.security_visitor_entry_events.create({
        data: {
          ...scope,
          entry_id: id,
          event_type: 'exited',
          intent_id: dto.intent_id,
          actor_id: actor.userId,
          changes: {},
          occurred_at: now,
        },
      });
      await auditSecurityOperation(tx, actor, {
        action: 'security.visitor.exited',
        resourceType: 'SecurityVisitorEntry',
        resourceId: id,
      });
    });
    const after = await findVisitorEntry(this.prisma, actor, id);
    if (!after) throw securityRecordNotFound();
    return this.view(actor, after, now);
  }

  async correct(
    actor: SecurityActor,
    id: string,
    dto: SecurityOpsVisitorCorrectionDto,
    now = new Date(),
  ) {
    return correctVisitor(this.prisma, actor, id, dto, now, (a, e, n) =>
      this.view(a, e, n),
    );
  }

  async list(
    actor: SecurityActor,
    query: SecurityOpsCursorQueryDto,
    now = new Date(),
  ) {
    await expireDueVisitorEntries(this.prisma, actor, now);
    const limit = securityPageLimit(query.limit);
    const rows = (await this.prisma.security_visitor_entries.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        ...afterSecurityCursor(decodeSecurityCursor(query.cursor)),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })) as VisitorEntryRow[];
    const page = securityPage(rows, limit);
    const corrections = await visitorCorrections(
      this.prisma,
      actor,
      page.data.map((r) => r.id),
    );
    return {
      ...page,
      data: page.data.map((r) => projectVisitorEntry(r, corrections, now)),
    };
  }

  private async view(actor: SecurityActor, entry: VisitorEntryRow, now: Date) {
    return projectVisitorEntry(
      entry,
      await visitorCorrections(this.prisma, actor, [entry.id]),
      now,
    );
  }
}
