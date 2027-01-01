import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import {
  releaseOnStepUp,
  StepUpRefusal,
} from '../../common/errors/step-up-refusal.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  isImpersonatedRequest,
  requestGrantPrincipalId,
  requestTenantId,
} from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import { holdsForRequestActor } from '../request-school-capability.helper';
import { GOVERNED, type GovernedFamily } from './lms-governed-records.contract';
import { deny, missing } from './lms-governed-refusal';

export type GovernedRequest = AuthenticatedRequest & {
  user?: { sessionId?: string | null };
};

export interface GovernedActor {
  tenantId: string;
  schoolId: string;
  personId: string;
  request: GovernedRequest;
}

type Client = PrismaService | Prisma.TransactionClient;

/**
 * Authority comes from stored grants only: the family's named capability
 * (drafter) or the school's named approver (publisher), each with the session's
 * proven second factor. No role label is read. `client` is the writing
 * transaction on every write, so the answer is read after the school lock.
 */
@Injectable()
export class LmsGovernedAuthority {
  constructor(private readonly named: NamedApproverService) {}

  /** A live school of the request's tenant; a support session sees nothing. */
  async actor(
    client: Client,
    request: GovernedRequest,
    schoolId: string,
  ): Promise<GovernedActor> {
    if (isImpersonatedRequest(request)) deny('LMS.GOVERNED.SUPPORT_SESSION');
    const tenantId = requestTenantId(request);
    const school = await client.organizations.findFirst({
      where: {
        id: schoolId,
        tenant_id: tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      select: { id: true },
    });
    if (!school) missing();
    return {
      tenantId,
      schoolId,
      personId: requestGrantPrincipalId(request),
      request,
    };
  }

  async requireDrafter(
    client: Client,
    actor: GovernedActor,
    family: GovernedFamily,
  ): Promise<void> {
    if (!(await this.holds(client, actor, family)))
      deny('LMS.GOVERNED.DRAFTER_NOT_AUTHORISED');
  }

  async requireApprover(
    tx: Prisma.TransactionClient,
    actor: GovernedActor,
    family: GovernedFamily,
  ): Promise<void> {
    if (!(await this.isApprover(actor, family, tx)))
      deny('LMS.GOVERNED.APPROVER_NOT_NAMED');
    if (!(await this.secondFactor(tx, actor)))
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your second factor. Nothing was written.',
      );
  }

  /** Reads are for a drafter or a named approver of the family. */
  async requireReader(
    client: Client,
    actor: GovernedActor,
    family: GovernedFamily,
  ): Promise<void> {
    if (await this.isApprover(actor, family)) return;
    await this.requireDrafter(client, actor, family);
  }

  private isApprover(
    actor: GovernedActor,
    family: GovernedFamily,
    tx?: Prisma.TransactionClient,
  ) {
    return this.named.isNamedApprover(
      actor.schoolId,
      GOVERNED[family].approver,
      actor.personId,
      tx,
    );
  }

  private async secondFactor(client: Client, actor: GovernedActor) {
    return Boolean(
      await loadSessionElevation(
        client,
        actor.personId,
        actor.request.user?.sessionId ?? null,
      ),
    );
  }

  private async holds(
    client: Client,
    actor: GovernedActor,
    family: GovernedFamily,
  ): Promise<boolean> {
    try {
      return await holdsForRequestActor(actor.request, client, {
        tenantId: actor.tenantId,
        organizationId: actor.schoolId,
        actorId: actor.personId,
        capability: GOVERNED[family].drafter,
        secondFactorVerified: await this.secondFactor(client, actor),
      });
    } catch (error) {
      return releaseOnStepUp(error);
    }
  }
}
