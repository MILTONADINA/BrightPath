/**
 * features/feature-32-recruitment.md, stored-grant admission (PROVISIONAL):
 * recruitment capabilities are the actor's stored school grants, decided by the
 * one reader (feature 30 FR-072). No role label is read. A capability that
 * needs a second factor is held only when this session proved one, and a
 * support session holds nothing.
 */
import { Injectable } from '@nestjs/common';
import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import {
  RECRUITMENT_CAPABILITIES,
  type RecruitmentCapability,
} from '../common/capabilities/recruitment.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentGrantSource } from './recruitment-capability.guard';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

const isStepUp = (error: unknown): error is DomainException =>
  error instanceof DomainException &&
  error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED;

@Injectable()
export class StoredRecruitmentGrantSource extends RecruitmentGrantSource {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  /** Held at any school of the actor's scope; a missing factor holds nothing. */
  async capabilitiesOf(
    actor: RequisitionActor,
  ): Promise<readonly RecruitmentCapability[]> {
    const held: RecruitmentCapability[] = [];
    for (const capability of RECRUITMENT_CAPABILITIES) {
      try {
        const schools = await this.heldAt(actor, capability);
        if (schools.length > 0) held.push(capability);
      } catch (error) {
        if (!isStepUp(error)) throw error;
      }
    }
    return held;
  }

  /** Throws the step-up refusal when only the second factor is missing. */
  async schoolsHolding(
    actor: RequisitionActor,
    capabilities: readonly RecruitmentCapability[],
  ): Promise<string[]> {
    const schools = new Set<string>();
    let stepUp: DomainException | undefined;
    for (const capability of capabilities) {
      try {
        const held = await this.heldAt(actor, capability);
        held.forEach((school) => schools.add(school));
      } catch (error) {
        if (!isStepUp(error)) throw error;
        stepUp = error;
      }
    }
    if (schools.size === 0 && stepUp) throw stepUp;
    return [...schools];
  }

  private async heldAt(
    actor: RequisitionActor,
    capability: RecruitmentCapability,
  ): Promise<string[]> {
    if (actor.impersonated) return [];
    const schools = await schoolsHolding(
      actor.tenantId,
      actor.userId,
      capability,
      new Date(),
      this.prisma,
      actor.secondFactorVerified === true,
    );
    return schools.filter((id) => scopeCoversOrganization(actor.scope, id));
  }
}
