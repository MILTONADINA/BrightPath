import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ControlPlaneAuthorityPort,
  ControlPlaneFamily,
} from './locale-policy-authority.ports';

export const JURISDICTION_DRAFT_DUTY = 'locale.jurisdiction_profile.draft';
export const JURISDICTION_PUBLISH_DUTY = 'locale.jurisdiction_profile.publish';

/**
 * Feature 24 SV-2 (PROVISIONAL): the schema variant catalogue is drafted and
 * published by holders of a live platform-operator grant, read on every call
 * and again in the writing transaction (LC-009). JP-2 (PROVISIONAL):
 * jurisdiction profiles need the named duty on the signed operator roster and
 * the live operator grant, drafting and publishing named apart. The lifecycle
 * refuses the drafter's own publish. A role label grants nothing.
 */
@Injectable()
export class PlatformOperatorVariantAuthority implements ControlPlaneAuthorityPort {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  mayDraft(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(family, personId, JURISDICTION_DRAFT_DUTY, tx);
  }

  mayApprove(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(family, personId, JURISDICTION_PUBLISH_DUTY, tx);
  }

  private holds(
    family: ControlPlaneFamily,
    personId: string,
    jurisdictionDuty: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (family === 'institution_schema_variants')
      return holdsLivePlatformOperator(tx ?? this.prisma, personId);
    if (family === 'jurisdiction_profiles')
      return this.sources.holdsAsOperator(personId, jurisdictionDuty, tx);
    return Promise.resolve(false);
  }
}
