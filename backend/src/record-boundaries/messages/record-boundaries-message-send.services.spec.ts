import { ErrorCode } from '../../common/errors/error-codes';
import { acceptOrReplay } from './message-audience-accept.helper';
import {
  assertMessageSendAdmitted,
  resolveMessageSenderScope,
} from './message-audience-access.helper';
import { currentRecipients } from './message-audience-revalidate.helper';
import { insertSnapshot } from './message-audience-snapshot.helper';
import { assertAcceptedAttachments } from './message-attachment-accept.helper';
import {
  deriveClassAudience,
  isSenderAssignedToClass,
} from './message-class-audience.helper';
import { RecordBoundariesMessageClassService } from './record-boundaries-message-class.service';
import * as directModule from './record-boundaries-message-direct.service';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./message-audience-accept.helper');
jest.mock('./message-audience-access.helper', () => ({
  ...jest.requireActual('./message-audience-access.helper'),
  assertMessageSendAdmitted: jest.fn(),
  resolveMessageSenderScope: jest.fn(),
}));
jest.mock('./message-audience-revalidate.helper');
jest.mock('./message-audience-snapshot.helper');
jest.mock('./message-attachment-accept.helper');
jest.mock('./message-class-audience.helper');

const { RecordBoundariesMessageDirectService } = directModule;
const TENANT = 't-1';
const SCHOOL = 's-1';
const dispatcher = {} as never;
const scopeOne = { tenantWide: false, organizationIds: [SCHOOL] };
const tx = { tx: true };

function mkPrisma() {
  return {
    classes: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (assertMessageSendAdmitted as jest.Mock).mockReset();
  (resolveMessageSenderScope as jest.Mock).mockResolvedValue(scopeOne);
  (acceptOrReplay as jest.Mock).mockImplementation((_p, _d, _i, accept) =>
    accept(),
  );
  (assertAcceptedAttachments as jest.Mock).mockResolvedValue(['f-1']);
  (insertSnapshot as jest.Mock).mockResolvedValue({ id: 'snap' });
});

describe('RecordBoundariesMessageClassService', () => {
  const dto = {
    class_id: 'c-1',
    intent_id: 'i-1',
    body: 'hello',
    attachment_file_ids: ['f-1'],
  } as never;
  const plan = {
    audienceDigest: 'ad',
    recipientUserIds: ['g1', 'g2'],
    excludedCount: 1,
    exclusionCounts: { no_account: 1 },
  };

  it('stops at the admission check', () => {
    (assertMessageSendAdmitted as jest.Mock).mockImplementation(() => {
      throw new Error('not admitted');
    });
    const prisma = mkPrisma();
    const svc = new RecordBoundariesMessageClassService(
      prisma as never,
      dispatcher,
    );
    expect(() => svc.send('a', TENANT, ['teacher'], dto)).toThrow(
      'not admitted',
    );
    expect(resolveMessageSenderScope).not.toHaveBeenCalled();
  });

  it('answers 404 for a class outside tenant, school or the active set', async () => {
    const prisma = mkPrisma();
    prisma.classes.findFirst.mockResolvedValue(null);
    const svc = new RecordBoundariesMessageClassService(
      prisma as never,
      dispatcher,
    );
    await expect(svc.send('a', TENANT, [], dto)).rejects.toMatchObject({
      code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    });
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'c-1',
        tenant_id: TENANT,
        is_active: true,
      }),
      select: { id: true, organization_id: true },
    });
    expect(acceptOrReplay).not.toHaveBeenCalled();
  });

  it('refuses a sender who is not assigned to the class before attachments', async () => {
    const prisma = mkPrisma();
    prisma.classes.findFirst.mockResolvedValue({
      id: 'c-1',
      organization_id: SCHOOL,
    });
    (isSenderAssignedToClass as jest.Mock).mockResolvedValue(false);
    const svc = new RecordBoundariesMessageClassService(
      prisma as never,
      dispatcher,
    );
    await expect(svc.send('a', TENANT, [], dto)).rejects.toBeDefined();
    expect(assertAcceptedAttachments).not.toHaveBeenCalled();
  });

  it('re-checks the assignment inside the transaction and refuses if it was lost', async () => {
    const prisma = mkPrisma();
    prisma.classes.findFirst.mockResolvedValue({
      id: 'c-1',
      organization_id: SCHOOL,
    });
    (isSenderAssignedToClass as jest.Mock)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const svc = new RecordBoundariesMessageClassService(
      prisma as never,
      dispatcher,
    );
    await expect(svc.send('a', TENANT, [], dto)).rejects.toBeDefined();
    expect(insertSnapshot).not.toHaveBeenCalled();
    expect(isSenderAssignedToClass).toHaveBeenLastCalledWith(
      tx,
      { tenantId: TENANT, organizationId: SCHOOL, classId: 'c-1' },
      'a',
    );
  });

  it('commits the audience derived inside the serializable transaction', async () => {
    const prisma = mkPrisma();
    prisma.classes.findFirst.mockResolvedValue({
      id: 'c-1',
      organization_id: SCHOOL,
    });
    (isSenderAssignedToClass as jest.Mock).mockResolvedValue(true);
    (deriveClassAudience as jest.Mock).mockResolvedValue(plan);
    const svc = new RecordBoundariesMessageClassService(
      prisma as never,
      dispatcher,
    );
    expect(await svc.send('actor', TENANT, [], dto)).toEqual({ id: 'snap' });
    expect(insertSnapshot).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        tenantId: TENANT,
        organizationId: SCHOOL,
        kind: 'class',
        senderId: 'actor',
        classId: 'c-1',
        targetUserId: null,
        recipientUserIds: ['g1', 'g2'],
        excludedCount: 1,
        attachmentFileIds: ['f-1'],
        intentId: 'i-1',
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
    expect(acceptOrReplay).toHaveBeenCalledWith(
      prisma,
      dispatcher,
      expect.objectContaining({
        tenantId: TENANT,
        organizationId: SCHOOL,
        intentId: 'i-1',
      }),
      expect.any(Function),
    );
  });
});

describe('RecordBoundariesMessageDirectService', () => {
  const dto = {
    organization_id: SCHOOL,
    recipient_user_id: 'u-2',
    intent_id: 'i-1',
    body: 'hi',
    attachment_file_ids: [],
  } as never;

  afterEach(() => jest.restoreAllMocks());

  it('refuses while blocking rules are undefined, after the admission check', () => {
    const svc = new RecordBoundariesMessageDirectService(
      mkPrisma() as never,
      dispatcher,
    );
    expect(() => svc.send('a', TENANT, ['parent'], dto)).toThrow(
      expect.objectContaining({
        code: ErrorCode.MESSAGE_BLOCKING_RULES_UNDEFINED,
      }),
    );
    expect(assertMessageSendAdmitted).toHaveBeenCalled();
    expect(resolveMessageSenderScope).not.toHaveBeenCalled();
  });

  describe('once blocking rules are defined', () => {
    beforeEach(() => {
      jest.replaceProperty(
        directModule,
        'MESSAGE_BLOCKING_RULES_DEFINED',
        true,
      );
    });

    it('answers 404 for a school outside the sender scope', async () => {
      const svc = new RecordBoundariesMessageDirectService(
        mkPrisma() as never,
        dispatcher,
      );
      await expect(
        svc.send('a', TENANT, [], {
          ...(dto as object),
          organization_id: 'other',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
      expect(acceptOrReplay).not.toHaveBeenCalled();
    });

    it('treats an unrelated recipient as absent', async () => {
      (currentRecipients as jest.Mock).mockResolvedValue(new Set());
      const svc = new RecordBoundariesMessageDirectService(
        mkPrisma() as never,
        dispatcher,
      );
      await expect(svc.send('a', TENANT, [], dto)).rejects.toMatchObject({
        code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
      });
      expect(assertAcceptedAttachments).not.toHaveBeenCalled();
    });

    it('refuses a message to oneself even if the directory lists the sender', async () => {
      (currentRecipients as jest.Mock).mockResolvedValue(new Set(['a']));
      const svc = new RecordBoundariesMessageDirectService(
        mkPrisma() as never,
        dispatcher,
      );
      await expect(
        svc.send('a', TENANT, [], {
          ...(dto as object),
          recipient_user_id: 'a',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    });

    it('commits a two-party snapshot for a currently related recipient', async () => {
      (currentRecipients as jest.Mock).mockResolvedValue(new Set(['u-2']));
      const prisma = mkPrisma();
      const svc = new RecordBoundariesMessageDirectService(
        prisma as never,
        dispatcher,
      );
      expect(await svc.send('actor', TENANT, [], dto)).toEqual({ id: 'snap' });
      expect(currentRecipients).toHaveBeenCalledWith(
        prisma,
        {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          kind: 'direct',
          sender_user_id: 'actor',
          target_class_id: null,
        },
        ['u-2'],
      );
      expect(insertSnapshot).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          kind: 'direct',
          senderId: 'actor',
          targetUserId: 'u-2',
          recipientUserIds: ['u-2'],
          classId: null,
          excludedCount: 0,
        }),
      );
      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({ isolationLevel: 'Serializable' }),
      );
    });
  });
});
