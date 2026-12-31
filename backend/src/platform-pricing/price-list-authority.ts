import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The existing catalogue capability names: draft is manage, approve is approve. */
export type PriceListCapability =
  'saas.catalog.manage' | 'saas.catalog.approve';

export const PRICE_LIST_AUTHORITY = Symbol('PRICE_LIST_AUTHORITY');

/**
 * FR-032: who may draft and who may approve. The module binds the lifecycle
 * authority of the commercial offer (TenancyLifecycleAuthority) itself, so
 * both are admitted by one rule: signed roster entry and live operator grant.
 * The approver-differs-from-drafter rule needs the stored draft, so it is
 * enforced where the draft is read (the database functions), not here.
 */
export interface PriceListAuthorityPort {
  /** A write: roster, grant and a fresh step-up of the acting session. */
  assert(
    actorId: string,
    capability: PriceListCapability,
    request?: Request,
  ): Promise<void>;
  /** A read: roster and grant. */
  assertGranted(
    actorId: string,
    capability: PriceListCapability,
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
