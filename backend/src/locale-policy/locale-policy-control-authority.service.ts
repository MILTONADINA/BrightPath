import { Injectable } from '@nestjs/common';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ControlPlaneAuthorityPort,
  ControlPlaneFamily,
} from './locale-policy-authority.ports';

/**
 * Feature 24 SV-2 (PROVISIONAL): the schema variant catalogue is drafted and
 * published by holders of a live platform-operator grant, read on every call.
 * The lifecycle refuses the drafter's own publish. Every other control-plane
 * family keeps refusing.
 */
@Injectable()
export class PlatformOperatorVariantAuthority implements ControlPlaneAuthorityPort {
  constructor(private readonly prisma: PrismaService) {}

  mayDraft(family: ControlPlaneFamily, personId: string): Promise<boolean> {
    return this.holds(family, personId);
  }

  mayApprove(family: ControlPlaneFamily, personId: string): Promise<boolean> {
    return this.holds(family, personId);
  }

  private holds(
    family: ControlPlaneFamily,
    personId: string,
  ): Promise<boolean> {
    if (family !== 'institution_schema_variants') return Promise.resolve(false);
    return holdsLivePlatformOperator(this.prisma, personId);
  }
}
