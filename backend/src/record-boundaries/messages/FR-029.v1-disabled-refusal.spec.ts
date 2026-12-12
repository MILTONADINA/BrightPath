/**
 * FR-029 (BP-MESSAGE-GROUP-001) group messages are DISABLED in
 * FIRST_SCHOOL_PORTAL_V1 (OWNER-COMMS-001); group management, history
 * visibility and removal rules are undecided, so no group exists to address.
 * These tests prove the refusal, not a built group feature: every title stays
 * NOT_PROVEN for "built and enabled".
 */
import { APP_ROLES } from '../../auth/app-roles';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  RECORD_BOUNDARY_GRANTS,
  RECORD_BOUNDARY_OPERATIONS,
  RECORD_BOUNDARY_PROFILE_DENIED,
} from '../../common/capabilities/record-boundaries.capabilities';
import { currentRecipients } from './message-audience-revalidate.helper';
import { RecordBoundariesMessageGroupService } from './record-boundaries-message-group.service';
import {
  V1_ACTOR,
  V1_INTENT,
  V1_RECIPIENT,
  V1_SCHOOL,
  V1_TENANT,
  v1Db,
} from './message-v1-disabled.spec-helper';

const TITLE =
  'BP-MESSAGE-GROUP-001 FR-029 NOT_PROVEN (built and enabled; disabled in V1 per OWNER-COMMS-001, refusal proved)';
const GROUP = RECORD_BOUNDARY_OPERATIONS.MESSAGE_GROUP_SEND;
const dto = {
  intent_id: V1_INTENT,
  group_id: V1_SCHOOL,
  body: 'hello group',
} as never;

/** The refusal code, whether the service throws it or rejects with it. */
async function refusalCode(roles: string[]): Promise<string | undefined> {
  try {
    await new RecordBoundariesMessageGroupService().send(
      V1_ACTOR,
      V1_TENANT,
      roles,
      dto,
    );
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

describe('FR-029 group message refusal (disabled in V1)', () => {
  it(`${TITLE}: the profile denies the operation and no role holds its grant`, () => {
    expect(RECORD_BOUNDARY_PROFILE_DENIED.has(GROUP)).toBe(true);
    expect(RECORD_BOUNDARY_GRANTS[GROUP]).toEqual([]);
  });

  it.each(Object.values(APP_ROLES))(
    `${TITLE}: role %s is refused before any read or write`,
    async (role) => {
      await expect(refusalCode([role])).resolves.toBe(
        ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
      );
    },
  );

  it(`${TITLE}: a caller with no roles is refused the same way`, async () => {
    await expect(refusalCode([])).resolves.toBe(
      ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
    );
  });

  it(`${TITLE}: a caller-supplied member list is never current authority and no query is issued`, async () => {
    const { prisma } = v1Db();
    const current = await currentRecipients(
      prisma as never,
      {
        tenant_id: V1_TENANT,
        organization_id: V1_SCHOOL,
        kind: 'group',
        sender_user_id: V1_ACTOR,
        target_class_id: null,
      },
      [V1_RECIPIENT, V1_ACTOR],
    );
    expect(current.size).toBe(0);
    expect(prisma.comm_user_blocks.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
