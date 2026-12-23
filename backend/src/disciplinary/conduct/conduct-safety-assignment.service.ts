import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import {
  AppointConductAuthorityDto,
  ConductAuthorityCeremonyDto,
} from './conduct-authority.dto';
import {
  assertConductPrincipal,
  assertIndependent,
  authorizeConductCeremony,
  ceremonyDigest,
  recordConductCeremony,
  replayConductCeremony,
  versionConflict,
  type ConductCeremonyKind,
} from './conduct-authority-ceremony.helper';

/** J142: the unique appointment tuple stays live; every transition has a CAS and immutable receipt. */
@Injectable()
export class ConductSafetyAssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: NamedApproverService,
  ) {}

  async appoint(actor: PrincipalActor, dto: AppointConductAuthorityDto) {
    const family =
      dto.capability === 'conduct_safety_authority' ? 'safety' : 'retention';
    const kind = `${family}.appoint` as const;
    const digest = ceremonyDigest(actor, kind, null, dto);
    return this.conflictOnDuplicate(() =>
      this.prisma.$transaction(async (tx) => {
        const now = new Date();
        await authorizeConductCeremony(
          this.approver,
          tx,
          actor,
          dto,
          kind,
          now,
        );
        assertIndependent(actor, dto.principal_id);
        const replay = await replayConductCeremony(tx, actor, dto, digest);
        if (replay) return replay;
        if (dto.expected_version !== 0) versionConflict();
        await assertConductPrincipal(tx, actor, dto.principal_id);
        const row = await tx.conduct_safety_assignments.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            user_id: dto.principal_id,
            capability: dto.capability,
            granted_by: actor.principalId,
            granted_at: now,
            revoked_at: null,
            version: 1,
            policy_version_id: dto.policy_version_id,
            authority_grant_id: dto.authority_grant_id,
          },
          select: { id: true },
        });
        return recordConductCeremony(
          tx,
          actor,
          dto,
          kind,
          digest,
          row.id,
          0,
          1,
        );
      }),
    );
  }

  revoke(actor: PrincipalActor, id: string, dto: ConductAuthorityCeremonyDto) {
    return this.transition(actor, id, dto, 'revoke');
  }

  reinstate(
    actor: PrincipalActor,
    id: string,
    dto: ConductAuthorityCeremonyDto,
  ) {
    return this.transition(actor, id, dto, 'reinstate');
  }

  private async transition(
    actor: PrincipalActor,
    id: string,
    dto: ConductAuthorityCeremonyDto,
    action: 'revoke' | 'reinstate',
  ) {
    return this.conflictOnDuplicate(() =>
      this.prisma.$transaction(async (tx) => {
        // Target lookup is scoped and carries no authority; all checks repeat under
        // the same school lock used by canonical grant revocation before a write.
        const row = await tx.conduct_safety_assignments.findFirst({
          where: {
            id,
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
          },
        });
        if (!row) throw new NotFoundException('Assignment not found');
        if (
          row.capability !== 'conduct_safety_authority' &&
          row.capability !== 'conduct_retention_operator'
        )
          versionConflict();
        const kind: ConductCeremonyKind = `${row.capability === 'conduct_safety_authority' ? 'safety' : 'retention'}.${action}`;
        const digest = ceremonyDigest(actor, kind, id, dto);
        const now = new Date();
        await authorizeConductCeremony(
          this.approver,
          tx,
          actor,
          dto,
          kind,
          now,
        );
        assertIndependent(actor, row.user_id);
        const replay = await replayConductCeremony(tx, actor, dto, digest);
        if (replay) return replay;
        if (action === 'reinstate')
          await assertConductPrincipal(tx, actor, row.user_id);
        const changed = await tx.conduct_safety_assignments.updateMany({
          where: {
            id,
            tenant_id: actor.tenantId,
            organization_id: dto.organization_id,
            version: dto.expected_version,
            revoked_at: action === 'revoke' ? null : { not: null },
          },
          data: {
            version: { increment: 1 },
            revoked_at: action === 'revoke' ? now : null,
            ...(action === 'reinstate'
              ? { granted_by: actor.principalId, granted_at: now }
              : {}),
            policy_version_id: dto.policy_version_id,
            authority_grant_id: dto.authority_grant_id,
          },
        });
        if (changed.count !== 1) versionConflict();
        return recordConductCeremony(
          tx,
          actor,
          dto,
          kind,
          digest,
          id,
          dto.expected_version,
          dto.expected_version + 1,
        );
      }),
    );
  }

  private async conflictOnDuplicate<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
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
