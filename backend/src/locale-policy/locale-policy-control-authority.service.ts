import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ControlPlaneAuthorityPort,
  ControlPlaneFamily,
} from './locale-policy-authority.ports';

/**
 * Feature 24 SV-2 (PROVISIONAL): the schema variant catalogue is drafted and
 * published by holders of a live platform-operator grant, read on every call
 * and again in the writing transaction (LC-009). The lifecycle refuses the
 * drafter's own publish. Every other control-plane family keeps refusing.
 */
@Injectable()
export class PlatformOperatorVariantAuthority implements ControlPlaneAuthorityPort {
  constructor(private readonly prisma: PrismaService) {}

  mayDraft(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(family, personId, tx);
  }

  mayApprove(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(family, personId, tx);
  }

  private holds(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    if (family !== 'institution_schema_variants') return Promise.resolve(false);
    return holdsLivePlatformOperator(tx ?? this.prisma, personId);
  }
}
