import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import {
  loadPurposeGrant,
  appendPurposeGrant,
} from './conduct-purpose-grant-write.helper';
import {
  ConductAuthorityCeremonyDto,
  IssueConductPurposeDto,
  RenewConductPurposeDto,
} from './conduct-authority.dto';
import {
  assertConductPrincipal,
  assertIndependent,
  authorizeConductCeremony,
  ceremonyDigest,
  recordConductCeremony,
  replayConductCeremony,
  versionConflict,
  type ConductAuthorityTx,
  type ConductCeremonyKind,
} from './conduct-authority-ceremony.helper';
import { assertTargetSchool } from './conduct-authority-target.helper';

/** J141: issue/renew append a new grant; withdrawal appends an exact denial fact. */
@Injectable()
export class ConductPurposeGrantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: NamedApproverService,
  ) {}

  issue(actor: PrincipalActor, dto: IssueConductPurposeDto) {
    return this.run(
      actor,
      dto,
      'purpose.issue',
      null,
      async (tx, digest, now) => {
        await authorizeConductCeremony(
          this.approver,
          tx,
          actor,
          dto,
          'purpose.issue',
          now,
        );
        assertIndependent(actor, dto.principal_id);
        const prior = await replayConductCeremony(tx, actor, dto, digest);
        if (prior) return prior;
        if (dto.expected_version !== 0) versionConflict();
        await assertConductPrincipal(tx, actor, dto.principal_id);
        return appendPurposeGrant(
          tx,
          actor,
          dto,
          dto.principal_id,
          dto.partition,
          null,
          0,
          digest,
          now,
        );
      },
    );
  }

  renew(actor: PrincipalActor, grantId: string, dto: RenewConductPurposeDto) {
    return this.run(
      actor,
      dto,
      'purpose.renew',
      grantId,
      async (tx, digest, now) => {
        await assertTargetSchool(tx, actor, dto.organization_id);
        await authorizeConductCeremony(
          this.approver,
          tx,
          actor,
          dto,
          'purpose.renew',
          now,
        );
        // Read only after the decision (FR-022).
        const grant = await loadPurposeGrant(tx, actor, dto, grantId);
        assertIndependent(actor, grant.principal_id);
        const prior = await replayConductCeremony(tx, actor, dto, digest);
        if (prior) return prior;
        if (dto.expected_version !== grant.version) versionConflict();
        await assertConductPrincipal(tx, actor, grant.principal_id);
        const successor = await tx.conduct_purpose_grants.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            renewed_from_id: grant.id,
          },
          select: { id: true },
        });
        if (successor) versionConflict();
        return appendPurposeGrant(
          tx,
          actor,
          dto,
          grant.principal_id,
          grant.partition,
          grant.id,
          grant.version,
          digest,
          now,
        );
      },
    );
  }

  withdraw(
    actor: PrincipalActor,
    grantId: string,
    dto: ConductAuthorityCeremonyDto,
  ) {
    return this.run(
      actor,
      dto,
      'purpose.withdraw',
      grantId,
      async (tx, digest, now) => {
        await assertTargetSchool(tx, actor, dto.organization_id);
        await authorizeConductCeremony(
          this.approver,
          tx,
          actor,
          dto,
          'purpose.withdraw',
          now,
        );
        // Read only after the decision (FR-022).
        const grant = await loadPurposeGrant(tx, actor, dto, grantId);
        assertIndependent(actor, grant.principal_id);
        const prior = await replayConductCeremony(tx, actor, dto, digest);
        if (prior) return prior;
        if (dto.expected_version !== grant.version) versionConflict();
        const withdrawn = await tx.conduct_purpose_withdrawals.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            grant_id: grant.id,
          },
          select: { id: true },
        });
        if (withdrawn) versionConflict();
        await tx.conduct_purpose_withdrawals.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            grant_id: grant.id,
            withdrawn_by: actor.principalId,
            created_at: now,
          },
        });
        return recordConductCeremony(
          tx,
          actor,
          dto,
          'purpose.withdraw',
          digest,
          grant.id,
          grant.version,
          grant.version,
        );
      },
    );
  }

  private async run<T>(
    actor: PrincipalActor,
    dto: ConductAuthorityCeremonyDto,
    kind: ConductCeremonyKind,
    id: string | null,
    work: (tx: ConductAuthorityTx, digest: string, now: Date) => Promise<T>,
  ): Promise<T> {
    const digest = ceremonyDigest(actor, kind, id, dto);
    try {
      return await this.prisma.$transaction((tx) =>
        work(tx, digest, new Date()),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        versionConflict();
      throw error;
    }
  }
}
