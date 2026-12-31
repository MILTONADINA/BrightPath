import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSIONS_AUDIT_WRITER,
  type AdmissionsAuditWriter,
} from './admissions-audit-writer.port';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { recordedAuthors } from './admissions-publication-authorship.helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { provenanceData } from './admissions-publication-provenance.helper';
import {
  assertAuthenticatedActor,
  assertPublicationGrant,
  publicationNotFound,
  PublicationRequest,
} from './admissions-publication-grant.helper';
import {
  assertRecentStepUp,
  assertSchoolMember,
  assertWindowCurrent,
} from './admissions-publication-preconditions.helper';
import {
  AdmissionPublication,
  PublicationActor,
  publicationConflict,
  PUBLICATION_FAMILIES,
  validatePublication,
} from './admissions-policy-publication-input.helper';
import {
  findPublicationIntent,
  insertPublication,
  latestPublication,
  publicationScope,
  replayPublication,
} from './admissions-policy-publication-store.helper';

/** J118/J119/J120: internal append-only publisher for a school's named
 * approver. Intentionally has no controller or scheduled caller: no catalogue
 * binding or profile admission exists. Lock order is the approver grant lock
 * (as naming and withdrawal take it), then the school row, which is the SAME
 * lock the database publication and reservation INSERT triggers take; reads
 * after it arbitrate stale bases and capacity reductions against reservation
 * creation. No historical row changes.
 */
@Injectable({ scope: Scope.REQUEST })
export class AdmissionsPolicyPublicationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ADMISSIONS_AUDIT_WRITER)
    private readonly audit: AdmissionsAuditWriter,
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: PublicationRequest,
  ) {}

  async publish(
    actor: PublicationActor & { mfaVerified?: boolean },
    dto: AdmissionPublication,
  ) {
    validatePublication(dto);
    assertAuthenticatedActor(this.request, actor);
    await assertRecentStepUp(this.prisma, this.request);
    const family = PUBLICATION_FAMILIES[dto.kind];
    return this.prisma.$transaction(
      async (tx) => {
        await assertSchoolMember(
          tx,
          actor.tenantId,
          dto.organization_id,
          actor.userId,
        );
        await this.approvers.requireNamedApprover(
          dto.organization_id,
          family,
          actor.userId,
          tx,
        );
        const school = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.organizations
        WHERE tenant_id = ${actor.tenantId}::uuid AND id = ${dto.organization_id}::uuid
          AND type = 'school' AND is_active IS NOT FALSE AND archived_at IS NULL
        FOR UPDATE`;
        if (school.length !== 1) publicationNotFound();
        await assertPublicationGrant(tx, actor, dto);
        const prior = await findPublicationIntent(tx, actor, dto);
        if (prior) return replayPublication(prior, actor, dto);
        await assertWindowCurrent(tx, dto);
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
        await this.approvers.requireNamedApproverForWork(
          dto.organization_id,
          family,
          actor.userId,
          await recordedAuthors(tx, actor, dto),
          tx,
        );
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
