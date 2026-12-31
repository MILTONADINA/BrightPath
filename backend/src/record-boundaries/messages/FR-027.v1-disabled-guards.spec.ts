/**
 * FR-027 (BP-MESSAGE-DIRECT-001) direct-message guards, with the operation
 * DISABLED in FIRST_SCHOOL_PORTAL_V1 (OWNER-COMMS-001). These tests prove the
 * guards that stand behind the refusal; "built and enabled" needs a later
 * signed profile, so every title states that part as not proven.
 */
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () => ({
  ...jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  ),
  RECORD_BOUNDARY_PROFILE_DENIED: new Set(),
  isRecordBoundaryGranted: jest.fn(() => true),
}));
jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./message-audience-access.helper', () => ({
  ...jest.requireActual('./message-audience-access.helper'),
  resolveMessageSenderScope: jest.fn(() =>
    Promise.resolve({ tenantWide: false, organizationIds: [V1_SCHOOL] }),
  ),
}));
jest.mock('./message-audience-accept.helper', () => ({
  acceptOrReplay: jest.fn(
    (_p: unknown, _d: unknown, _i: unknown, accept: () => unknown) => accept(),
  ),
}));
jest.mock('./message-audience-revalidate.helper', () => ({
  currentRecipients: jest.fn(() => Promise.resolve(new Set([V1_RECIPIENT]))),
}));

import { SERIALIZABLE } from '../record-boundary-common.helper';
import { currentRecipients } from './message-audience-revalidate.helper';
import { RecordBoundariesMessageDirectService } from './record-boundaries-message-direct.service';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';
import {
  V1_ACTOR,
  V1_INTENT,
  V1_RECIPIENT,
  V1_SCHOOL,
  V1_TENANT,
  v1Db,
  type V1DbOptions,
} from './message-v1-disabled.spec-helper';

const TITLE =
  'BP-MESSAGE-DIRECT-001 FR-027 (guard only; built and enabled is not proven, disabled in V1 per OWNER-COMMS-001)';

function send(options: V1DbOptions, body = 'hello', files?: string[]) {
  const db = v1Db(options);
  // The root client reads no blocks of its own: only the transaction's do.
  const rootBlockFind = jest.fn(() => Promise.resolve([]));
  Object.assign(db.prisma, { comm_user_blocks: { findMany: rootBlockFind } });
  const service = new RecordBoundariesMessageDirectService(
    db.prisma,
    new RecordBoundariesMessageDispatchService(db.prisma),
  );
  const result = service.send(V1_ACTOR, V1_TENANT, ['teacher'], {
    intent_id: V1_INTENT,
    organization_id: V1_SCHOOL,
    recipient_user_id: V1_RECIPIENT,
    body,
    attachment_file_ids: files,
  });
  return { db, result, rootBlockFind };
}

describe('FR-027 direct message guards (disabled in V1)', () => {
  it.each([
    ['the sender blocked the recipient', V1_ACTOR, V1_RECIPIENT],
    ['the recipient blocked the sender', V1_RECIPIENT, V1_ACTOR],
  ])(
    `${TITLE}: %s, so nothing is stored and the refusal names no party`,
    async (_label, blocker, blockee) => {
      const { db, result } = send({
        blocks: [{ blocker_id: blocker, blockee_id: blockee }],
      });
      await expect(result).rejects.toMatchObject({
        message: 'MESSAGE_RECIPIENT_UNAVAILABLE',
      });
      expect(db.snapshotCreate).not.toHaveBeenCalled();
      expect(
        db.tx.message_recipient_operations.createMany,
      ).not.toHaveBeenCalled();
    },
  );

  it(`${TITLE}: the block read is tenant scoped, active only, and runs inside the writing transaction`, async () => {
    const { db, result, rootBlockFind } = send({});
    await result;
    expect(rootBlockFind).not.toHaveBeenCalled();
    expect(db.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(db.blockFind).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: V1_TENANT,
          state: 'active',
        }),
      }),
    );
    expect(db.snapshotCreate).toHaveBeenCalledTimes(1);
    // Inside the writing transaction: read after it opened, before the write.
    expect(db.prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      SERIALIZABLE,
    );
    const [opened] = db.prisma.$transaction.mock.invocationCallOrder;
    const [read] = db.blockFind.mock.invocationCallOrder;
    const [written] = db.snapshotCreate.mock.invocationCallOrder;
    expect(read).toBeGreaterThan(opened);
    expect(read).toBeLessThan(written);
  });

  it(`${TITLE}: a recipient outside the sender's current relationship is refused as absent, with nothing stored`, async () => {
    jest.mocked(currentRecipients).mockResolvedValueOnce(new Set());
    const { db, result } = send({});
    await expect(result).rejects.toMatchObject({
      code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    });
    expect(db.prisma.$transaction).not.toHaveBeenCalled();
    expect(db.snapshotCreate).not.toHaveBeenCalled();
  });

  it(`${TITLE}: unsafe markup is stored only in its allowlisted form`, async () => {
    const { db, result } = send(
      {},
      'hi<script>alert(1)</script><img src=x onerror=alert(2)>',
    );
    await result;
    const stored = db.snapshotCreate.mock.calls[0][0].data.body;
    expect(stored).toContain('hi');
    expect(stored).not.toMatch(/<script|onerror|alert/i);
  });

  it(`${TITLE}: an attachment that is not an accepted file refuses the send with no snapshot, recipient operation or delivery`, async () => {
    const { db, result } = send({ acceptedFileIds: [] }, 'hello', [
      '66666666-6666-4666-8666-666666666666',
    ]);
    await expect(result).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    });
    expect(db.prisma.$transaction).not.toHaveBeenCalled();
    expect(db.snapshotCreate).not.toHaveBeenCalled();
    expect(
      db.tx.message_recipient_operations.createMany,
    ).not.toHaveBeenCalled();
  });
});
