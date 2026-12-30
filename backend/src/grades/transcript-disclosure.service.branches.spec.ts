import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptDisclosureService } from './transcript-disclosure.service';
import { assertDisclosureAuthorized } from './transcript-disclosure-authority.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

jest.mock('./transcript-disclosure-authority.helper', () => ({
  assertDisclosureAuthorized: jest.fn(),
}));
jest.mock('./transcript-request-scope.helper', () => ({
  transcriptRequestSchoolWhere: jest.fn(),
}));

const T = 'tenant-1';
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const grantDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'g1',
    purpose_code: ' admission ',
    recipient_id: ' uni-1 ',
    status: 'granted',
    ...over,
  }) as never;
const selDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 's1',
    purpose_code: ' admission ',
    recipient_id: ' uni-1 ',
    transcript_type: 'official',
    ...over,
  }) as never;

function setup() {
  const tx = {
    transcript_disclosure_grants: { create: jest.fn() },
    transcript_requests: {
      findFirst: jest.fn().mockResolvedValue({ id: 'r1', student_id: 'stu-1' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    transcript_request_selections: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    transcript_disclosure_grants: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    transcript_request_selections: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new TranscriptDisclosureService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (assertDisclosureAuthorized as jest.Mock).mockResolvedValue(undefined);
  (transcriptRequestSchoolWhere as jest.Mock).mockResolvedValue({
    tenant_id: T,
    organization_id: { in: ['s1'] },
  });
});

describe('recordGrant', () => {
  it('stores trimmed purpose and recipient and audits on the same transaction', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_disclosure_grants.create.mockResolvedValue({ id: 'gr1' });
    await expect(svc.recordGrant(T, 'u1', grantDto())).resolves.toEqual({
      id: 'gr1',
    });
    expect(
      tx.transcript_disclosure_grants.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: T,
      intent_id: 'g1',
      purpose_code: 'admission',
      recipient_id: 'uni-1',
      status: 'granted',
      granted_by: 'u1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptDisclosureGrant',
        resourceId: 'gr1',
        changes: { purpose_code: 'admission', status: 'granted' },
      }),
      { tx },
    );
  });

  it('replays an identical intent and conflicts on a differing one', async () => {
    const { prisma, svc } = setup();
    const same = {
      purpose_code: 'admission',
      recipient_id: 'uni-1',
      status: 'granted',
    };
    prisma.transcript_disclosure_grants.findFirst.mockResolvedValue(same);
    await expect(svc.recordGrant(T, 'u1', grantDto())).resolves.toBe(same);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.transcript_disclosure_grants.findFirst.mockResolvedValue({
      ...same,
      status: 'withdrawn',
    });
    await expect(svc.recordGrant(T, 'u1', grantDto())).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('handles a unique race: replay, mismatch, lost intent; others rethrow', async () => {
    const { tx, prisma, svc } = setup();
    tx.transcript_disclosure_grants.create.mockRejectedValue(unique());
    const same = {
      purpose_code: 'admission',
      recipient_id: 'uni-1',
      status: 'granted',
    };
    prisma.transcript_disclosure_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(same);
    await expect(svc.recordGrant(T, 'u1', grantDto())).resolves.toBe(same);
    prisma.transcript_disclosure_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...same, recipient_id: 'x' });
    await expect(svc.recordGrant(T, 'u1', grantDto())).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.transcript_disclosure_grants.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.recordGrant(T, 'u1', grantDto())).rejects.toThrow(
      'Grant intent conflicts',
    );
    tx.transcript_disclosure_grants.create.mockRejectedValue(new Error('boom'));
    await expect(svc.recordGrant(T, 'u1', grantDto())).rejects.toThrow('boom');
  });
});

describe('selectForRequest', () => {
  it('selects only after the request is in the caller school and the exact grant authorizes it', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_request_selections.create.mockResolvedValue({ id: 'sel1' });
    await expect(
      svc.selectForRequest('r1', T, 'u1', selDto()),
    ).resolves.toEqual({ id: 'sel1' });
    expect(tx.transcript_requests.findFirst.mock.calls[0][0].where).toEqual({
      id: 'r1',
      tenant_id: T,
      organization_id: { in: ['s1'] },
    });
    expect(tx.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 'stu-1',
      tenant_id: T,
    });
    expect(assertDisclosureAuthorized).toHaveBeenCalledWith(
      tx,
      T,
      'admission',
      'uni-1',
    );
    expect(
      tx.transcript_request_selections.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: T,
      request_id: 'r1',
      intent_id: 's1',
      purpose_code: 'admission',
      recipient_id: 'uni-1',
      transcript_type: 'official',
      selected_by: 'u1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'TranscriptRequestSelection',
        changes: {
          requestId: 'r1',
          purpose_code: 'admission',
          transcript_type: 'official',
        },
      }),
      { tx },
    );
  });

  it('is not found for a request outside scope, or whose student is gone, and never authorizes', async () => {
    const { tx, svc } = setup();
    tx.transcript_requests.findFirst.mockResolvedValue(null);
    await expect(
      svc.selectForRequest('r1', T, 'u1', selDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    tx.transcript_requests.findFirst.mockResolvedValue({
      id: 'r1',
      student_id: 'stu-1',
    });
    tx.students.findFirst.mockResolvedValue(null);
    await expect(
      svc.selectForRequest('r1', T, 'u1', selDto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(assertDisclosureAuthorized).not.toHaveBeenCalled();
  });

  it('writes nothing when the disclosure grant is refused', async () => {
    const { tx, svc } = setup();
    (assertDisclosureAuthorized as jest.Mock).mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(
      svc.selectForRequest('r1', T, 'u1', selDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.transcript_request_selections.create).not.toHaveBeenCalled();
  });

  it('replays the identical selection and conflicts when any element differs', async () => {
    const { prisma, svc } = setup();
    const same = {
      request_id: 'r1',
      purpose_code: 'admission',
      recipient_id: 'uni-1',
      transcript_type: 'official',
    };
    prisma.transcript_request_selections.findFirst.mockResolvedValue(same);
    await expect(svc.selectForRequest('r1', T, 'u1', selDto())).resolves.toBe(
      same,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    for (const diff of [
      { request_id: 'r2' },
      { purpose_code: 'x' },
      { recipient_id: 'x' },
      { transcript_type: 'x' },
    ]) {
      prisma.transcript_request_selections.findFirst.mockResolvedValue({
        ...same,
        ...diff,
      });
      await expect(
        svc.selectForRequest('r1', T, 'u1', selDto()),
      ).rejects.toThrow('different selection');
    }
  });

  it('maps a unique race to a conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.transcript_request_selections.create.mockRejectedValue(unique());
    await expect(svc.selectForRequest('r1', T, 'u1', selDto())).rejects.toThrow(
      'Selection intent conflicts',
    );
    tx.transcript_request_selections.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(svc.selectForRequest('r1', T, 'u1', selDto())).rejects.toThrow(
      'boom',
    );
  });
});
