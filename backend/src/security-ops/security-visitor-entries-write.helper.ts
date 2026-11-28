import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  bindVisitorIdentity,
  visitorExpiryInstant,
} from '../common/graph-security-operations-policy-helper';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';
import {
  assertSameIntent,
  auditSecurityOperation,
  isUniqueViolation,
  securityIntentDigest,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import {
  findVisitorEntry,
  latestVisitorProcedure,
  projectVisitorEntry,
  visitorCorrectionChanges,
  type VisitorEntryRow,
} from './security-visitor-entries.helper';
import type {
  SecurityOpsVisitorCorrectionDto,
  SecurityOpsVisitorEntryCreateDto,
} from './dto/security-operations.dto';

/** The service's own entry projection, passed in so it stays the one view path. */
export type VisitorEntryView = (
  actor: SecurityActor,
  entry: VisitorEntryRow,
  now: Date,
) => Promise<ReturnType<typeof projectVisitorEntry>>;

/** Register and correct write paths of SecurityVisitorEntriesService. */
export async function registerVisitor(
  prisma: PrismaService,
  actor: SecurityActor,
  dto: SecurityOpsVisitorEntryCreateDto,
  now: Date,
  view: VisitorEntryView,
) {
  const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  const digest = securityIntentDigest('security.visitor.register', actor, dto);
  const prior = await findVisitorEntry(prisma, actor, dto.id);
  if (prior) {
    assertSameIntent(prior.request_digest, digest);
    return view(actor, prior, now);
  }
  const procedure = await latestVisitorProcedure(prisma, actor);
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
  const tz = await resolveTenantTimezone(prisma, actor.tenantId);
  const expiresAt = visitorExpiryInstant(
    now,
    tenantDayStartUtc(tz, now),
    procedure.dayBoundaryMinutes,
  );
  try {
    const row = await prisma.$transaction(async (tx) => {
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
        data: {
          ...scope,
          entry_id: dto.id,
          event_type: 'registered',
          actor_id: actor.userId,
          changes: { procedure_version: procedure.version },
          occurred_at: now,
        },
      });
      await auditSecurityOperation(tx, actor, {
        action: 'security.visitor.registered',
        resourceType: 'SecurityVisitorEntry',
        resourceId: dto.id,
      });
      return entry;
    });
    return projectVisitorEntry(row, [], now);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await findVisitorEntry(prisma, actor, dto.id);
    if (!winner) throw securityRecordNotFound();
    assertSameIntent(winner.request_digest, digest);
    return view(actor, winner, now);
  }
}

export async function correctVisitor(
  prisma: PrismaService,
  actor: SecurityActor,
  id: string,
  dto: SecurityOpsVisitorCorrectionDto,
  now: Date,
  view: VisitorEntryView,
) {
  const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  const entry = await findVisitorEntry(prisma, actor, id);
  if (!entry) throw securityRecordNotFound();
  const digest = securityIntentDigest('security.visitor.correct', actor, {
    id,
    ...dto,
  });
  const replay = await prisma.security_visitor_entry_events.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
  });
  if (replay) {
    assertSameIntent(replay.request_digest ?? 'non-correction-intent', digest);
    return view(actor, entry, now);
  }
  const procedure = await latestVisitorProcedure(prisma, actor);
  const changes = visitorCorrectionChanges(dto, procedure);
  if (!changes.ok) {
    throw new DomainException(
      ErrorCode.SECURITY_VISITOR_FIELD_NOT_PERMITTED,
      'The correction names identity fields the entry procedure does not require',
      { fields: changes.fields },
    );
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.security_visitor_entry_events.create({
        data: {
          ...scope,
          entry_id: id,
          event_type: 'corrected',
          intent_id: dto.intent_id,
          actor_id: actor.userId,
          reason: dto.reason,
          changes: changes.changes,
          request_digest: digest,
          occurred_at: now,
        },
      });
      await auditSecurityOperation(tx, actor, {
        action: 'security.visitor.corrected',
        resourceType: 'SecurityVisitorEntry',
        resourceId: id,
        changes: { fields: Object.keys(changes.changes).length },
      });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
  return view(actor, entry, now);
}
