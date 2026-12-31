import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
// The token module: the runtime itself imports from role-grants.
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import type { PlatformContractCapability } from '../common/capabilities/platform-contracts.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The one actor of a platform contract route (feature 93 FR-016): the signed-in
 * operator. A support session is refused; the person must hold a live
 * platform-operator grant AND be named for the capability on the verified
 * operator roster; a write also needs a fresh step-up of the acting session.
 */
@Injectable()
export class PlatformOperatorActs {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly ceremonies: PurposeElevationRuntime | null = null,
  ) {}

  /** The admitted person for a read, or a refusal. */
  async read(
    req: Request,
    capability: PlatformContractCapability,
  ): Promise<string> {
    return this.admit(req, capability);
  }

  /** As `read`, then the step-up. `drafterId` names whose item is approved. */
  async write(
    req: Request,
    capability: PlatformContractCapability,
    drafterId?: string,
  ): Promise<string> {
    const personId = await this.admit(req, capability, drafterId);
    if (!(await this.steppedUp(personId, req))) {
      throw new DomainException(
        ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
        'A fresh step-up for this operation is required',
        { capability },
      );
    }
    return personId;
  }

  async recheck(
    tx: Prisma.TransactionClient,
    personId: string,
    capability: PlatformContractCapability,
    drafterId?: string,
  ) {
    if (
      !(await holdsLivePlatformOperator(tx, personId)) ||
      !(
        await this.sources.decide({
          tx,
          personId,
          capability,
          drafterId,
          records: true,
        })
      ).granted
    ) {
      throw new DomainException(
        ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
        'This operation is not granted to the caller.',
      );
    }
  }

  private async admit(
    req: Request,
    capability: PlatformContractCapability,
    drafterId?: string,
  ): Promise<string> {
    const personId = requestGrantPrincipalId(req);
    const held =
      !req.user?.tenant_id &&
      (await holdsLivePlatformOperator(this.prisma, personId)) &&
      (await this.sources.holdsForCaller(personId, capability, { drafterId }));
    if (!held) {
      throw new DomainException(
        ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
        'This operation is not granted to the caller.',
      );
    }
    return personId;
  }

  /** A missing runtime or session, or another person's session, is not fresh. */
  private async steppedUp(personId: string, req: Request): Promise<boolean> {
    if (!this.ceremonies) return false;
    try {
      const ctx = await resolveCeremonyContext(this.ceremonies.context, req);
      if (ctx.userId !== personId) return false;
      return await this.ceremonies.purposeElevation.isElevated(
        ctx,
        'PLATFORM_TENANT_LIFECYCLE',
      );
    } catch {
      return false;
    }
  }
}
