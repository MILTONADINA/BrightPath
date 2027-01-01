import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import {
  loadPurposeGrant,
  appendPurposeGrant,
  withdrawPurposeGrant,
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
  replayConductCeremony,
  versionConflict,
  type ConductAuthorityTx,
  type ConductCeremonyKind,
} from './conduct-authority-ceremony.helper';
import { provenNoEffectOnRefusal } from './conduct-live-approver.helper';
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
        await assertConductPrincipal(
          tx,
          actor,
          dto.organization_id,
          dto.principal_id,
        );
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
        await assertConductPrincipal(
          tx,
          actor,
          dto.organization_id,
          grant.principal_id,
        );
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
        return withdrawPurposeGrant(tx, actor, dto, grant, digest, now);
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
      return await provenNoEffectOnRefusal(() =>
        this.prisma.$transaction((tx) => work(tx, digest, new Date())),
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
