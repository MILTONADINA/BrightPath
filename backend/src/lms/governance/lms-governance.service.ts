import { ConflictException, Injectable } from '@nestjs/common';
import type { lms_governance_versions as Version } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  GovernanceFamily,
  GovernanceHistoryQuery,
  GovernanceSourcesQuery,
  LmsGovernancePublishDto,
} from './lms-governance.dto';
import { authorize, governanceActor } from './lms-governance.guard';
import { governanceSources } from './lms-governance-sources';

function refuse(code: string): never {
  throw new ConflictException({ code, state: 'not_available' });
}
function view(row: Version, person: string) {
  return {
    version: row.version_no,
    state: row.state,
    reason: row.reason,
    recordedAt: row.created_at.toISOString(),
    ownDraft: row.author_id === person,
    label: row.source_label,
    sourceId: row.source_id,
    sourceVersion: row.source_version,
  };
}
const states = { draft: 'draft', publish: 'published', withdraw: 'withdrawn' };

@Injectable()
export class LmsGovernanceService {
  constructor(private readonly db: PrismaService) {}
  async sources(
    req: AuthenticatedRequest,
    family: GovernanceFamily,
    q: GovernanceSourcesQuery,
  ) {
    const { scope } = governanceActor(req, q.schoolId);
    const page = await governanceSources(this.db, scope, family, {
      after: q.after,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      after: page.after,
      items: page.items.map(({ id, version, label }) => ({
        id,
        version,
        label,
      })),
    };
  }
  async history(
    req: AuthenticatedRequest,
    family: GovernanceFamily,
    q: GovernanceHistoryQuery,
  ) {
    const { scope, person } = governanceActor(req, q.schoolId);
    const rows = await this.db.lms_governance_versions.findMany({
      where: {
        ...scope,
        family,
        version_no: q.before ? { lt: q.before } : undefined,
      },
      orderBy: { version_no: 'desc' },
      take: 51,
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: rows.slice(0, 50).map((row) => view(row, person)),
      before: rows.length > 50 ? rows[49].version_no : undefined,
    };
  }
  async publish(
    req: AuthenticatedRequest,
    family: GovernanceFamily,
    dto: LmsGovernancePublishDto,
  ) {
    let attempted = false;
    try {
      const { scope, person } = governanceActor(req, dto.schoolId);
      const reason = dto.reason.trim();
      const state = states[dto.action];
      return await this.db.$transaction(async (tx) => {
        await lockSchoolGrants(tx, scope.tenant_id, scope.organization_id);
        await authorize(tx, req, dto.schoolId, family);
        const store = tx.lms_governance_versions;
        const replay = await store.findFirst({
          where: { ...scope, intent_id: dto.intentId },
        });
        if (replay) {
          if (
            replay.actor_id !== person ||
            replay.family !== family ||
            replay.reason !== reason ||
            replay.state !== state ||
            replay.version_no !== dto.baseVersion + 1 ||
            replay.source_id !== dto.sourceId ||
            replay.source_version !== dto.sourceVersion
          )
            refuse('GOVERNANCE_INTENT_CONFLICT');
          return view(replay, person);
        }
        const head = await store.findFirst({
          where: { ...scope, family },
          orderBy: { version_no: 'desc' },
        });
        if ((head?.version_no ?? 0) !== dto.baseVersion)
          refuse('GOVERNANCE_BASE_VERSION_STALE');
        if (dto.action !== 'draft') {
          if (
            !head ||
            head.state !== (dto.action === 'publish' ? 'draft' : 'published') ||
            head.source_id !== dto.sourceId ||
            head.source_version !== dto.sourceVersion
          )
            refuse('GOVERNANCE_BASE_VERSION_STALE');
          if (!head.author_id || head.author_id === person)
            refuse('GOVERNANCE_SELF_APPROVAL_DENIED');
        }
        const source =
          dto.action === 'withdraw' && head
            ? {
                label: head.source_label,
                profile: head.profile_version,
                operation: head.operation_id,
                version: head.source_version,
              }
            : (await governanceSources(tx, scope, family, { id: dto.sourceId }))
                .items[0];
        if (
          !source ||
          source.version !== dto.sourceVersion ||
          (dto.action === 'publish' &&
            (head?.source_label !== source.label ||
              head.operation_id !== source.operation ||
              head.profile_version !== source.profile))
        )
          refuse('GOVERNANCE_SOURCE_STALE');
        await authorize(tx, req, dto.schoolId, family);
        attempted = true;
        const row = await store.create({
          data: {
            ...scope,
            family,
            version_no: dto.baseVersion + 1,
            intent_id: dto.intentId,
            actor_id: person,
            author_id: dto.action === 'draft' ? person : head!.author_id,
            reason,
            state,
            source_id: dto.sourceId,
            source_version: dto.sourceVersion,
            source_label: source.label,
            profile_version: source.profile,
            operation_id: source.operation,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenant_id,
            school_id: scope.organization_id,
            user_id: person,
            action: 'lms.governance.record.publish',
            resource_type: 'LmsGovernanceVersion',
            resource_id: row.id,
            status: 'success',
            changes: { family, state, version_no: row.version_no },
          },
        });
        return view(row, person);
      });
    } catch (error) {
      if (!attempted && error instanceof Error)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
