/**
 * FR-029 (BP-MESSAGE-GROUP-001; BP-MESSAGE-GROUP-AC-001): a group message needs
 * an explicitly managed group with membership, history-visibility and removal
 * rules. None is defined by the spec or BLUEPRINT, so the path refuses with
 * MESSAGE_GROUP_RULES_UNDEFINED after the deny-by-default admission, and no
 * group recipient is ever treated as current.
 */
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  );
  return {
    ...actual,
    RECORD_BOUNDARY_PROFILE_DENIED: new Set(),
    isRecordBoundaryGranted: jest.fn(() => true),
  };
});
import { isRecordBoundaryGranted } from '../../common/capabilities/record-boundaries.capabilities';
import { currentRecipients } from './message-audience-revalidate.helper';
import { RecordBoundariesMessageGroupService } from './record-boundaries-message-group.service';

const dto = {
  intent_id: '00000000-0000-4000-8000-0000000000e1',
  group_id: '00000000-0000-4000-8000-0000000000f1',
  body: 'Hello group',
};

describe('FR-029 group message', () => {
  it('refuses an ungranted caller with MESSAGE_AUDIENCE_NOT_APPROVED', () => {
    (isRecordBoundaryGranted as jest.Mock).mockReturnValueOnce(false);
    let error: unknown;
    try {
      void new RecordBoundariesMessageGroupService().send('a', 't', [], dto);
    } catch (e) {
      error = e;
    }
    expect(error).toMatchObject({
      code: ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
    });
  });

  it('refuses with MESSAGE_GROUP_RULES_UNDEFINED once admitted', async () => {
    await expect(
      new RecordBoundariesMessageGroupService().send(
        'a',
        't',
        ['teacher'],
        dto,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.MESSAGE_GROUP_RULES_UNDEFINED });
  });

  it('treats nobody as a current group recipient at effect or read time', async () => {
    const prisma = {
      $queryRaw: jest.fn(),
      user_roles: { findMany: jest.fn() },
    };
    const current = await currentRecipients(
      prisma as never,
      {
        tenant_id: 't',
        organization_id: 'o',
        kind: 'group',
        sender_user_id: 'a',
        target_class_id: null,
      },
      ['u1'],
    );
    expect(current.size).toBe(0);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
