import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import type { AuthorizationSnapshot } from './authorization-snapshot.helper';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import {
  claimEffect,
  effectDigest,
  settleEffect,
} from './ceremony-effect.helper';
import { decideLink, decideUnlink } from './identity-link-policy.helper';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
} from './identity-provider.adapter';

type Result = { id: string; status: 'linked' | 'unlinked' };

/**
 * FR-006 / FR-007 / US-05.6. Disabled in release 1 (the controller's release
 * guard denies first); this is the server contract once a profile admits it.
 * Every read and write is predicated on the actor's live tenant AND principal;
 * a link held by another principal is a review conflict, never a merge.
 */
@Injectable()
export class IdentityLinkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: AuthorizationSnapshotService,
    @Inject(IDENTITY_PROVIDER_ADAPTER)
    private readonly provider: IdentityProviderAdapter,
  ) {}

  private scoped(s: AuthorizationSnapshot, capability: string): string {
    // INV-TENANCY-012: a missing tenant is refused, never coerced to ''.
    const tenantId = s.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    this.authz.require(s, {
      capability,
      tenantId,
      leafSchoolId: s.leafSchoolId,
      minimumAssurance: 'aal2',
    });
    return tenantId;
  }

  async link(
    s: AuthorizationSnapshot,
    input: { provider: string; proof: string; intent_id: string },
  ): Promise<Result> {
    const tenantId = this.scoped(s, 'identity.link');
    const proof = await this.provider.verifyIdentityProof(
      s.subjectId,
      input.provider,
      input.proof,
    );
    if (proof.kind === 'unavailable') throw ceremonyUnavailable();
    const providerSubject =
      proof.kind === 'ok' ? proof.value.providerSubject : '';
    const key = {
      operation: 'auth.identities.link' as const,
      actorId: s.subjectId,
      scope: tenantId,
      intentId: input.intent_id,
      digest: effectDigest({ provider: input.provider, providerSubject }),
    };
    return this.prisma.$transaction(async (tx) => {
      const claim = await claimEffect(tx, key);
      if (claim.kind === 'replay' && claim.resultRef)
        return { id: claim.resultRef, status: 'linked' as const };
      const held = await tx.$queryRaw<
        Array<{ principal_id: string }>
      >(Prisma.sql`
        SELECT principal_id FROM public.identity_links
         WHERE provider = ${input.provider} AND provider_subject = ${providerSubject}
           AND state = 'active' LIMIT 1`);
      const decision = decideLink({
        principalId: s.subjectId,
        subjectHeldBy: held[0]?.principal_id ?? null,
        freshProofVerified: proof.kind === 'ok',
      });
      if (!decision.ok) {
        throw new DomainException(
          ErrorCode.AUTH_IDENTITY_LINK_CONFLICT,
          'This identity cannot be linked.',
        );
      }
      const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO public.identity_links (tenant_id, principal_id, provider, provider_subject, intent_id)
        VALUES (${tenantId}::uuid, ${s.subjectId}::uuid, ${input.provider}, ${providerSubject}, ${input.intent_id})
        RETURNING id`);
      await settleEffect(tx, key, rows[0].id);
      return { id: rows[0].id, status: 'linked' as const };
    });
  }

  async unlink(
    s: AuthorizationSnapshot,
    input: { link_id: string; intent_id: string },
  ): Promise<Result> {
    const tenantId = this.scoped(s, 'identity.unlink');
    const key = {
      operation: 'auth.identities.unlink' as const,
      actorId: s.subjectId,
      scope: tenantId,
      intentId: input.intent_id,
      digest: effectDigest({ linkId: input.link_id }),
    };
    return this.prisma.$transaction(async (tx) => {
      const claim = await claimEffect(tx, key);
      if (claim.kind === 'replay' && claim.resultRef)
        return { id: claim.resultRef, status: 'unlinked' as const };
      const links = await tx.$queryRaw<
        Array<{ id: string; principal_id: string }>
      >(Prisma.sql`
        SELECT id, principal_id FROM public.identity_links
         WHERE tenant_id = ${tenantId}::uuid AND state = 'active'
           AND (principal_id = ${s.subjectId}::uuid OR id = ${input.link_id}::uuid)
         ORDER BY id LIMIT 100 FOR UPDATE`);
      const mapped = links.map((l) => ({
        id: l.id,
        principalId: l.principal_id,
      }));
      const decision = decideUnlink({
        actorPrincipalId: s.subjectId,
        target: mapped.find((l) => l.id === input.link_id) ?? null,
        actorActiveLinks: mapped.filter((l) => l.principalId === s.subjectId),
      });
      if (!decision.ok) {
        throw decision.reason === 'LAST_FACTOR'
          ? new DomainException(
              ErrorCode.AUTH_IDENTITY_LAST_FACTOR,
              'The last sign-in method cannot be removed.',
            )
          : new DomainException(
              ErrorCode.AUTH_CEREMONY_REFUSED,
              'This identity cannot be unlinked.',
            );
      }
      await tx.$queryRaw(Prisma.sql`
        UPDATE public.identity_links SET state = 'unlinked', unlinked_at = clock_timestamp()
         WHERE id = ${input.link_id}::uuid AND tenant_id = ${tenantId}::uuid
           AND principal_id = ${s.subjectId}::uuid AND state = 'active'`);
      // A removed credential must not keep authenticating: fence every session.
      await tx.$queryRaw(
        Prisma.sql`SELECT public.bff_revoke_all(${s.subjectId}::uuid) AS epoch`,
      );
      await settleEffect(tx, key, input.link_id);
      return { id: input.link_id, status: 'unlinked' as const };
    });
  }
}
