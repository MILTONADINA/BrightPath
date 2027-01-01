import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { platformOperatorAuthorityRead } from '../auth/role-grants/role-grant.resolver';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';

/** The existing catalogue capability names: draft is manage, approve is approve. */
export type PriceListCapability =
  'saas.catalog.manage' | 'saas.catalog.approve';

export const PRICE_LIST_AUTHORITY = Symbol('PRICE_LIST_AUTHORITY');

/**
 * FR-032: who may draft and who may approve. The price list and school offer
 * services bind the lifecycle authority of the commercial offer, never a copy.
 * The approver-differs-from-drafter rule needs the stored draft, so it is
 * enforced where the draft is read (the database functions), not here.
 */
export interface PriceListAuthorityPort {
  /** A write: grant and fresh step-up; `tx` reads both again under the lock. */
  assert(
    actorId: string,
    capability: PriceListCapability,
    request?: Request,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void>;
  /** A read: grant only; it records nothing. */
  assertGranted(
    actorId: string,
    capability: PriceListCapability,
    request?: Request,
  ): Promise<void>;
}

const refused = (capability: PriceListCapability) =>
  new DomainException(
    ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    'This price list operation is not granted',
    { capability },
  );

/** Default: grants nothing. */
@Injectable()
export class DenyAllPriceListAuthority implements PriceListAuthorityPort {
  assert(_actorId: string, capability: PriceListCapability): Promise<void> {
    return Promise.reject(refused(capability));
  }

  assertGranted(
    _actorId: string,
    capability: PriceListCapability,
  ): Promise<void> {
    return Promise.reject(refused(capability));
  }
}

/**
 * The plan entitlement routes' authority (INV-AUTHZ-044): a LIVE
 * platform-operator grant in the grant store
 * that itself holds the capability among its operations, read on every
 * request. A role label alone never admits, nor does a grant held by an
 * account with a tenant (INV-AUTHZ-355).
 */
@Injectable()
export class OperatorGrantPriceListAuthority {
  constructor(private readonly prisma: PrismaService) {}

  async assert(
    actorId: string,
    capability: PriceListCapability,
  ): Promise<void> {
    const live = await platformOperatorAuthorityRead(this.prisma, {
      principalId: actorId,
      now: new Date(),
    });
    if (live.rows.length === 0) throw refused(capability);
    // Only among the grants that are live: a revoked or ended row never counts.
    const holding = await this.prisma.access_grants.findFirst({
      where: {
        id: { in: live.rows.map((grant) => grant.id) },
        tenant_id: null,
        operations: { has: capability },
      },
      select: { id: true },
    });
    if (!holding) throw refused(capability);
  }
}
