import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { provenanceData } from './admissions-publication-provenance.helper';
import {
  assertPublicationGrant,
  publicationNotFound,
} from './admissions-publication-grant.helper';
import {
  AdmissionPublication,
  PublicationActor,
  publicationConflict,
  validatePublication,
} from './admissions-policy-publication-input.helper';
import {
  findPublicationIntent,
  insertPublication,
  latestPublication,
  publicationScope,
  replayPublication,
} from './admissions-policy-publication-store.helper';

/** J118/J119/J120: internal school-signed append-only publisher. Intentionally
 * has no controller or scheduled caller: no catalogue binding/profile admission
 * exists. The existing principal-grant issue path remains the only issuer.
 * The school row is the SAME transaction lock taken by the database publication
 * and reservation INSERT triggers; reads after lock arbitrate stale bases and
 * capacity reductions against reservation creation. No historical row changes.
 */
@Injectable()
export class AdmissionsPolicyPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async publish(
    actor: PublicationActor & { mfaVerified?: boolean },
    dto: AdmissionPublication,
  ) {
    validatePublication(dto);
    return this.prisma.$transaction(
      async (tx) => {
        const school = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.organizations
        WHERE tenant_id = ${actor.tenantId}::uuid AND id = ${dto.organization_id}::uuid
          AND type = 'school' AND is_active IS NOT FALSE AND archived_at IS NULL
        FOR UPDATE`;
        if (school.length !== 1) publicationNotFound();
        await assertPublicationGrant(tx, actor, dto);
        const prior = await findPublicationIntent(tx, actor, dto);
        if (prior) return replayPublication(prior, actor, dto);
        const latest = await latestPublication(tx, actor, dto);
        if ((latest?.version ?? 0) !== dto.base_version) {
          throw publicationConflict('Publication base version is stale.');
        }
        if (dto.kind === 'CAPACITY') {
          const held = await tx.admission_capacity_reservations.aggregate({
            where: {
              ...publicationScope(actor, dto),
              programme_id: dto.programme_id,
              period_id: dto.period_id,
              state: 'RESERVED',
            },
            _count: { _all: true },
            _max: { slot_no: true },
          });
          if (
            held._count._all > dto.capacity ||
            (held._max.slot_no ?? 0) > dto.capacity
          ) {
            throw publicationConflict('Capacity is below active reservations.');
          }
        }
        const row = await insertPublication(tx, actor, dto);
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId: actor.tenantId,
            schoolId: dto.organization_id,
            userId: actor.userId,
            action: 'CREATE',
            resourceType: 'AdmissionPolicyPublication',
            resourceId: row.id,
            changes: {
              ...provenanceData(dto),
              kind: dto.kind,
              version: row.version,
              grant_id: dto.grant_id,
              signoff_ref: dto.signoff_ref,
            },
          },
          'ADMISSION_POLICY_PUBLISHED',
        );
        return row;
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }
}
