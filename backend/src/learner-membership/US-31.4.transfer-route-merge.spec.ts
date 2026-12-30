import { Reflector } from '@nestjs/core';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { TransfersController } from './transfers.controller';
import { TransferInternalProfileGuard } from './transfer-route-merge.guard';

// OP-DEDUP-TRANSFERS: `/transfers` (POST, GET /:id, source- and
// destination-decision) was bound by both the feature 22 saga controller and
// the feature 31 internal-transfer controller; Express served only the
// feature 31 one. Feature 22 owns the route. These tests (moved from
// record-boundaries/transfers/US-31.4.spec.ts) prove the survivor keeps every
// refusal the removed handler enforced.

const proto = TransfersController.prototype as unknown as Record<
  string,
  object
>;
const handlers = [
  'open',
  'sourceDecision',
  'destinationDecision',
  'get',
] as const;

function contextFor(handler: object): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => TransfersController,
  } as unknown as ExecutionContext;
}

async function codeOf(fn: () => unknown): Promise<string | undefined> {
  try {
    await fn();
  } catch (error) {
    return (error as { getResponse?: () => { code?: string } }).getResponse?.()
      .code;
  }
  return undefined;
}

describe('OP-DEDUP-TRANSFERS survivor keeps the removed internal-transfer refusals', () => {
  it.each(handlers)(
    'US-31.4 declares an empty role list on %s so RolesGuard denies it (OWNER-GRANT-001)',
    (method) => {
      expect(Reflect.getMetadata(ROLES_KEY, proto[method])).toEqual([]);
      expect(Reflect.getMetadata(GUARDS_METADATA, proto[method])).toContain(
        RolesGuard,
      );
    },
  );

  it.each(['open', 'sourceDecision', 'destinationDecision'] as const)(
    'refuses %s with TRANSFER.INTERNAL.NOT_APPROVED while the profile keeps it off',
    async (method) => {
      const guard = new TransferInternalProfileGuard(new Reflector());
      expect(
        await codeOf(() => guard.canActivate(contextFor(proto[method]))),
      ).toBe(ErrorCode.TRANSFER_INTERNAL_NOT_APPROVED);
    },
  );

  // FR-035 (destination approver independent of the source approver) is a rule
  // over internal_transfers records, which no longer have a route; it is not
  // applied to feature 22 external sagas (NEEDS OWNER: re-path or re-spec).
});
