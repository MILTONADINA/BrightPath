import { randomUUID } from 'node:crypto';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { ErrorCode } from '../../common/errors/error-codes';
import { ENROLMENT_FORBIDDEN_EFFECTS, ENROLMENT_WRITE_SURFACE } from '../../enrolment-create/enrolment-side-effect.guard';
import { TransfersController } from './transfers.controller';
import { TransfersService } from './transfers.service';
import { TRANSFER_WRITE_SURFACE } from './transfer-record.helper';
import { T, codeOf, requestBody } from './transfers.spec-helper';

// US-31.4 (BP-ENROLMENT-CREATE-001, BP-TRANSFER-INTERNAL-001;
// BP-BLUEPRINT-0051-R01-AC-001): enrolment and internal transfer create exact
// memberships without side effects. This file uses the REAL capability module:
// transfer is list C in FIRST_SCHOOL_PORTAL_V1 and its grants are empty.

function untouchedPrisma() {
  const calls: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get(_t, delegate: string) {
        if (delegate === 'then') return undefined;
        calls.push(delegate);
        return new Proxy(
          {},
          {
            get(_x, method: string) {
              return async () => {
                calls.push(`${delegate}.${method}`);
                return delegate === 'user_roles' ? [] : null;
              };
            },
          },
        );
      },
    },
  );
  return { prisma, calls };
}

describe('US-31.4 enrolment and internal transfer without side effects', () => {
  it.each([
    ['request', (s: TransfersService) => s.request(T.TENANT, T.REQUESTER, requestBody())],
    [
      'source decision',
      (s: TransfersService) =>
        s.sourceDecision(T.TENANT, T.SOURCE_APPROVER, randomUUID(), {
          decision: 'approve',
          intent_id: randomUUID(),
        }),
    ],
    [
      'destination decision',
      (s: TransfersService) =>
        s.destinationDecision(T.TENANT, T.DESTINATION_APPROVER, randomUUID(), {
          decision: 'accept',
          intent_id: randomUUID(),
        }),
    ],
  ])(
    'refuses the transfer %s with TRANSFER.INTERNAL.NOT_APPROVED before any read',
    async (_label, call) => {
      const { prisma, calls } = untouchedPrisma();
      const service = new TransfersService(prisma as never);
      expect(await codeOf(call(service))).toBe(
        ErrorCode.TRANSFER_INTERNAL_NOT_APPROVED,
      );
      expect(calls).toEqual([]);
    },
  );

  it('answers a transfer read with not-found while no role holds the read grant', async () => {
    const { prisma, calls } = untouchedPrisma();
    const service = new TransfersService(prisma as never);
    expect(
      await codeOf(service.read(T.TENANT, T.SOURCE_APPROVER, randomUUID())),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    expect(calls.some((c) => c.startsWith('internal_transfers'))).toBe(false);
  });

  it.each(['request', 'sourceDecision', 'destinationDecision', 'read'] as const)(
    'declares an empty role list on %s so RolesGuard denies it (OWNER-GRANT-001)',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        TransfersController.prototype[method],
      );
      expect(roles).toEqual([]);
    },
  );

  it('enrolment then transfer: neither write surface carries a guardian grant, invoice or placement', () => {
    const forbidden = new Set(Object.values(ENROLMENT_FORBIDDEN_EFFECTS).flat());
    for (const [delegate] of [...ENROLMENT_WRITE_SURFACE, ...TRANSFER_WRITE_SURFACE]) {
      expect(forbidden.has(delegate)).toBe(false);
    }
  });
});
