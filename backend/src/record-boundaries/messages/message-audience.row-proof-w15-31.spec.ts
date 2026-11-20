import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesMessageDirectService } from './record-boundaries-message-direct.service';
import { MESSAGE_BLOCKING_RULES_DEFINED } from './record-boundaries-message-direct.service';
import { RecordBoundariesMessageGroupService } from './record-boundaries-message-group.service';
import { currentRecipients } from './message-audience-revalidate.helper';
import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS,
} from '../../common/capabilities/record-boundaries.capabilities';

const ACTOR = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';
const ORGANIZATION = '33333333-3333-4333-8333-333333333333';
const RECIPIENT = '44444444-4444-4444-8444-444444444444';

const directDto = {
  intent_id: '55555555-5555-4555-8555-555555555555',
  organization_id: ORGANIZATION,
  recipient_user_id: RECIPIENT,
  body: 'Hello',
};

const groupDto = {
  intent_id: '66666666-6666-4666-8666-666666666666',
  group_id: ORGANIZATION,
  body: 'Hello group',
};

/**
 * A Prisma stand-in that records every property touch and refuses to answer,
 * so a test proves the boundary refused BEFORE any read or write rather than
 * merely that some query happened to return a value.
 */
function untouchedPrisma() {
  const touched: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get: (_target, property) => {
        touched.push(String(property));
        return () => Promise.reject(new Error('Prisma must not be reached'));
      },
    },
  );
  return { prisma, touched };
}

describe('BP-MESSAGE-DIRECT-001 FR-027 the direct audience boundary is deny-by-default', () => {
  it('BP-MESSAGE-DIRECT-001 FR-027 NOT_PROVEN (blocking rules are undecided: who may block whom, its scope, its effect on retained history and its appeal)', () => {
    const { prisma, touched } = untouchedPrisma();
    const dispatcher = { resume: jest.fn() };
    const service = new RecordBoundariesMessageDirectService(
      prisma as never,
      dispatcher as never,
    );

    // The real capability catalogue grants no role the direct-send operation
    // (OWNER-GRANT-001 is undecided), so even a staff role is refused first.
    expect(
      RECORD_BOUNDARY_GRANTS[RECORD_BOUNDARY_OPERATIONS.MESSAGE_DIRECT_SEND],
    ).toEqual([]);
    for (const roles of [[], ['teacher'], ['school_admin']]) {
      expect(() => service.send(ACTOR, TENANT, roles, directDto)).toThrow(
        expect.objectContaining({
          code: ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
        }),
      );
    }

    // The second undecided decision is recorded, not guessed: with a grant the
    // path would still refuse because no blocking contract exists.
    expect(MESSAGE_BLOCKING_RULES_DEFINED).toBe(false);

    expect(touched).toEqual([]);
    expect(dispatcher.resume).not.toHaveBeenCalled();
  });
});

describe('BP-MESSAGE-GROUP-001 FR-029 the group audience boundary is deny-by-default', () => {
  it('BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (group management, membership history visibility and removal rules are undecided, so no group can be created or addressed)', async () => {
    const service = new RecordBoundariesMessageGroupService();

    expect(
      RECORD_BOUNDARY_GRANTS[RECORD_BOUNDARY_OPERATIONS.MESSAGE_GROUP_SEND],
    ).toEqual([]);
    for (const roles of [[], ['teacher'], ['school_admin']]) {
      expect(() => service.send(ACTOR, TENANT, roles, groupDto)).toThrow(
        expect.objectContaining({
          code: ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
        }),
      );
    }

    // Effect/read time never treats a caller-supplied group list as current:
    // no group membership directory exists, so nobody is a current recipient
    // and no query is issued.
    const { prisma, touched } = untouchedPrisma();
    await expect(
      currentRecipients(
        prisma as never,
        {
          tenant_id: TENANT,
          organization_id: ORGANIZATION,
          kind: 'group',
          sender_user_id: ACTOR,
          target_class_id: null,
        },
        [RECIPIENT],
      ),
    ).resolves.toEqual(new Set());
    expect(touched).toEqual([]);
  });
});
