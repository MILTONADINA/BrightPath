import {
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { parseWorkOrderEvidenceKinds } from '../common/graph-security-operations-policy-helper';
import {
  afterSecurityCursor,
  auditSecurityOperation,
  decodeSecurityCursor,
  securityPage,
  securityPageLimit,
  type SecurityActor,
} from './security-operations.helper';
import type { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import { typeView } from './security-governed-views.helper';
import {
  assertLifecycleId,
  invalidLifecycleCommand,
  lifecycleAuditChanges,
  lifecycleConflict,
  lifecycleScope,
  requireLifecycleAuthority,
  requireLifecycleReplay,
  SECURITY_LIFECYCLE_AUTHORITY,
  type SecurityLifecycleAuthoritySource,
} from './security-governed-lifecycle.helper';

export interface WorkOrderTypePublication {
  id: string;
  expectedVersion: number;
  typeCode: string;
  requiredEvidenceKinds: string[];
  /** Part of the replay digest: the reviewed draft this publishes. */
  draftId?: string;
}

/** Unregistered, non-activating publication primitive. No tenant CRUD route.
 * Immutable school-policy insertion follows assessment-policy-persistence.helper.
 * The school supplies its evidence vocabulary; no engineering closure default.
 */
@Injectable()
export class SecurityGovernedConfigurationService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SECURITY_LIFECYCLE_AUTHORITY)
    private readonly authority?: SecurityLifecycleAuthoritySource,
  ) {}

  /**
   * FR-017 (PROVISIONAL ruling): another person drafts what the appointee
   * publishes, so this one-step route writes nothing; see the drafts routes.
   */
  async refuseUndraftedPublication(actor: SecurityActor, now = new Date()) {
    await this.prisma.$transaction(async (tx) => {
      await requireLifecycleAuthority(
        this.authority,
        tx,
        actor,
        'facility.workorder_type.publish',
        now,
      );
    });
    throw new ForbiddenException({ code: 'SECURITY_LIFECYCLE_DRAFT_REQUIRED' });
  }

  async publishWorkOrderType(
    actor: SecurityActor,
    command: WorkOrderTypePublication,
    now = new Date(),
    /** Runs under the publication lock, after a replay is answered. */
    refuseDraft?: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    assertLifecycleId(command.id);
    const kinds = parseWorkOrderEvidenceKinds(command.requiredEvidenceKinds);
    if (
      !/^[a-z][a-z0-9_]{0,39}$/.test(command.typeCode) ||
      !Number.isSafeInteger(command.expectedVersion) ||
      command.expectedVersion < 0 ||
      command.expectedVersion >= 2147483647 ||
      !kinds ||
      kinds.length > 30 ||
      kinds.length !== command.requiredEvidenceKinds.length
    )
      invalidLifecycleCommand();
    const operation = 'facility.workorder_type.publish';
    return withNaturalKeyLock(
      this.prisma,
      'security-governed-lifecycle',
      [actor.tenantId, actor.schoolId],
      async (tx) => {
        const reference = await requireLifecycleAuthority(
          this.authority,
          tx,
          actor,
          operation,
          now,
        );
        const scope = lifecycleScope(actor);
        const prior = await tx.facility_work_order_types.findFirst({
          where: { ...scope, id: command.id },
        });
        if (prior) {
          await requireLifecycleReplay(
            tx,
            actor,
            operation,
            command.id,
            command,
          );
          return { publication: prior, replayed: true };
        }
        await refuseDraft?.(tx);
        const current = await tx.facility_work_order_types.findFirst({
          where: { ...scope, type_code: command.typeCode },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        if ((current?.version ?? 0) !== command.expectedVersion)
          lifecycleConflict();
        const publication = await tx.facility_work_order_types.create({
          data: {
            ...scope,
            id: command.id,
            type_code: command.typeCode,
            version: command.expectedVersion + 1,
            required_evidence_kinds: kinds,
            created_by: actor.userId,
            created_at: now,
          },
        });
        await auditSecurityOperation(tx, actor, {
          action: operation,
          resourceType: 'FacilityWorkOrderType',
          resourceId: publication.id,
          changes: lifecycleAuditChanges(actor, operation, command, reference),
        });
        return { publication, replayed: false };
      },
    );
  }

  /** Every published version of the caller's school, newest first. */
  async listWorkOrderTypes(
    actor: SecurityActor,
    query: SecurityOpsCursorQueryDto,
  ) {
    const limit = securityPageLimit(query.limit);
    const rows = await this.prisma.facility_work_order_types.findMany({
      where: {
        ...lifecycleScope(actor),
        ...afterSecurityCursor(decodeSecurityCursor(query.cursor)),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = securityPage(rows, limit);
    return {
      ...page,
      data: page.data.map(typeView),
      pagination: 'LIVE_KEYSET' as const,
    };
  }
}
