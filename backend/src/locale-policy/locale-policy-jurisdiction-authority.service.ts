import { Injectable } from '@nestjs/common';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import type { ControlPlaneAuthorityPort } from './locale-policy-authority.ports';

export const JURISDICTION_CONTROL_AUTHORITY = Symbol(
  'LOCALE_POLICY_JURISDICTION_CONTROL_AUTHORITY',
);

/**
 * Feature 24 JP-2 (PROVISIONAL): jurisdiction profiles are drafted and
 * published by holders of a live platform-operator grant, read on every call.
 * The lifecycle refuses the drafter's own publish.
 */
@Injectable()
export class PlatformOperatorJurisdictionAuthority implements ControlPlaneAuthorityPort {
  constructor(private readonly prisma: PrismaService) {}

  mayDraft(_family: unknown, personId: string): Promise<boolean> {
    return holdsLivePlatformOperator(this.prisma, personId);
  }

  mayApprove(_family: unknown, personId: string): Promise<boolean> {
    return holdsLivePlatformOperator(this.prisma, personId);
  }
}
