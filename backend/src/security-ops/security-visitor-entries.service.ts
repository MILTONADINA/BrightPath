import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  bindVisitorIdentity,
  visitorExpiryInstant,
} from '../common/graph-security-operations-policy-helper';
import { resolveTenantTimezone, tenantDayStartUtc } from '../common/tenant-timezone.util';
import {
  afterSecurityCursor,
  assertSameIntent,
  auditSecurityOperation,
  decodeSecurityCursor,
  isUniqueViolation,
  securityIntentDigest,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  expireDueVisitorEntries,
  findVisitorEntry,
  latestVisitorProcedure,
  projectVisitorEntry,
  visitorCorrectionChanges,
  visitorCorrections,
  type VisitorEntryRow,
} from './security-visitor-entries.helper';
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

  async register(actor: SecurityActor, dto: SecurityOpsVisitorEntryCreateDto, now = new Date()) {
    const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
    const digest = securityIntentDigest('security.visitor.register', actor, dto);
    const prior = await findVisitorEntry(this.prisma, actor, dto.id);
    if (prior) {
      assertSameIntent(prior.request_digest, digest);
      return this.view(actor, prior, now);
    }
    const procedure = await latestVisitorProcedure(this.prisma, actor);
    if (!procedure) {
      throw new DomainException(
        ErrorCode.SECURITY_VISITOR_PROCEDURE_UNCONFIGURED,
        'The school has no entry procedure with a retention class; nothing is collected',
      );
    }
    const identity = bindVisitorIdentity(dto, procedure);
    if (!identity.ok) {
      throw new DomainException(
        identity.refusal === 'identity_required'
          ? ErrorCode.SECURITY_VISITOR_IDENTITY_REQUIRED
          : ErrorCode.SECURITY_VISITOR_FIELD_NOT_PERMITTED,
        'The visitor identity does not match the school entry procedure',
        { fields: identity.fields },
      );
    }
    const tz = await resolveTenantTimezone(this.prisma, actor.tenantId);
    const expiresAt = visitorExpiryInstant(now, tenantDayStartUtc(tz, now), procedure.dayBoundaryMinutes);
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const entry = await tx.security_visitor_entries.create({
          data: {
            id: dto.id,
            ...scope,
            visitor_name: dto.visitor_name.trim(),
            purpose: dto.purpose.trim(),
            host_name: dto.host_name?.trim() || null,
            id_document_number: identity.fields.id_document_number ?? null,
            phone: identity.fields.phone ?? null,
            email: identity.fields.email ?? null,
            procedure_version: procedure.version,
            retention_class: procedure.retentionClass,
            staff_performed_procedure: true,
            recorded_by: actor.userId,
            entered_at: now,
            expires_at: expiresAt,
            request_digest: digest,
          },
        });
        await tx.security_visitor_entry_events.create({
          data: { ...scope, entry_id: dto.id, event_type: 'registered', actor_id: actor.userId, changes: { procedure_version: procedure.version }, occurred_at: now },
        });
        await auditSecurityOperation(tx, actor, { action: 'security.visitor.registered', resourceType: 'SecurityVisitorEntry', resourceId: dto.id });
        return entry;
      });
      return projectVisitorEntry(row, [], now);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await findVisitorEntry(this.prisma, actor, dto.id);
      if (!winner) throw securityRecordNotFound();
      assertSameIntent(winner.request_digest, digest);
      return this.view(actor, winner, now);
    }
  }

  async exit(actor: SecurityActor, id: string, dto: SecurityOpsVisitorExitDto, now = new Date()) {
    const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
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
        data: { ...scope, entry_id: id, event_type: 'exited', intent_id: dto.intent_id, actor_id: actor.userId, changes: {}, occurred_at: now },
      });
      await auditSecurityOperation(tx, actor, { action: 'security.visitor.exited', resourceType: 'SecurityVisitorEntry', resourceId: id });
    });
    const after = await findVisitorEntry(this.prisma, actor, id);
    if (!after) throw securityRecordNotFound();
    return this.view(actor, after, now);
  }

  async correct(actor: SecurityActor, id: string, dto: SecurityOpsVisitorCorrectionDto, now = new Date()) {
    const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
    const entry = await findVisitorEntry(this.prisma, actor, id);
    if (!entry) throw securityRecordNotFound();
    const digest = securityIntentDigest('security.visitor.correct', actor, { id, ...dto });
    const replay = await this.prisma.security_visitor_entry_events.findFirst({
      where: { ...scope, intent_id: dto.intent_id },
    });
    if (replay) {
      assertSameIntent(replay.request_digest ?? 'non-correction-intent', digest);
      return this.view(actor, entry, now);
    }
    const procedure = await latestVisitorProcedure(this.prisma, actor);
    const changes = visitorCorrectionChanges(dto, procedure);
    if (!changes.ok) {
      throw new DomainException(
        ErrorCode.SECURITY_VISITOR_FIELD_NOT_PERMITTED,
        'The correction names identity fields the entry procedure does not require',
        { fields: changes.fields },
      );
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.security_visitor_entry_events.create({
          data: { ...scope, entry_id: id, event_type: 'corrected', intent_id: dto.intent_id, actor_id: actor.userId, reason: dto.reason, changes: changes.changes, request_digest: digest, occurred_at: now },
        });
        await auditSecurityOperation(tx, actor, { action: 'security.visitor.corrected', resourceType: 'SecurityVisitorEntry', resourceId: id, changes: { fields: Object.keys(changes.changes).length } });
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
    return this.view(actor, entry, now);
  }

  async list(actor: SecurityActor, query: SecurityOpsCursorQueryDto, now = new Date()) {
    await expireDueVisitorEntries(this.prisma, actor, now);
    const limit = securityPageLimit(query.limit);
    const rows = (await this.prisma.security_visitor_entries.findMany({
      where: { tenant_id: actor.tenantId, organization_id: actor.schoolId, ...afterSecurityCursor(decodeSecurityCursor(query.cursor)) },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    })) as VisitorEntryRow[];
    const page = securityPage(rows, limit);
    const corrections = await visitorCorrections(this.prisma, actor, page.data.map((r) => r.id));
    return { ...page, data: page.data.map((r) => projectVisitorEntry(r, corrections, now)) };
  }

  private async view(actor: SecurityActor, entry: VisitorEntryRow, now: Date) {
    return projectVisitorEntry(entry, await visitorCorrections(this.prisma, actor, [entry.id]), now);
  }
}
