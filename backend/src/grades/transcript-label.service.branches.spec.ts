import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptLabelService } from './transcript-label.service';
import {
  TranscriptLabelError,
  labelTranscript,
} from './transcript-labels.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

jest.mock('./transcript-labels.helper', () => ({
  ...jest.requireActual('./transcript-labels.helper'),
  labelTranscript: jest.fn(),
}));
jest.mock('./transcript-request-scope.helper', () => ({
  transcriptRequestSchoolWhere: jest.fn(),
}));

const T = 't1';
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    scope: 'official',
    authenticity: 'issued',
    as_of: '2026-05-01T00:00:00Z',
    completeness_rule_satisfied: true,
    results: [],
    ...over,
  }) as never;
const labels = {
  scope: 'official',
  authenticity: 'issued',
  as_of: '2026-05-01T00:00:00Z',
  pending_results: ['a'],
  appealed_results: [],
  omitted_results: ['b', 'c'],
};
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = {
    transcript_requests: {
      findFirst: jest.fn().mockResolvedValue({ id: 'r1' }),
    },
    transcript_label_records: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    transcript_label_records: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new TranscriptLabelService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  (labelTranscript as jest.Mock).mockReturnValue(labels);
  (transcriptRequestSchoolWhere as jest.Mock).mockResolvedValue({
    tenant_id: T,
    organization_id: { in: ['s1'] },
  });
});

describe('TranscriptLabelService.recordLabels', () => {
  it('maps a label-rule refusal to a coded 422 and never writes', async () => {
    const { prisma, svc } = setup();
    (labelTranscript as jest.Mock).mockImplementation(() => {
      throw new TranscriptLabelError(
        'TRANSCRIPT.LABEL.FORBIDDEN' as never,
        'not allowed',
      );
    });
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.LABEL.FORBIDDEN' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rethrows unexpected rule errors unchanged', async () => {
    const { svc } = setup();
    const boom = new Error('boom');
    (labelTranscript as jest.Mock).mockImplementation(() => {
      throw boom;
    });
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toBe(boom);
  });

  it('records the label set in the caller school and audits counts only', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_label_records.create.mockResolvedValue({ id: 'l1' });
    await expect(svc.recordLabels('r1', T, 'u1', dto())).resolves.toEqual({
      id: 'l1',
    });
    expect(tx.transcript_requests.findFirst.mock.calls[0][0].where).toEqual({
      id: 'r1',
      tenant_id: T,
      organization_id: { in: ['s1'] },
    });
    expect(
      tx.transcript_label_records.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      request_id: 'r1',
      intent_id: 'i1',
      scope: 'official',
      authenticity: 'issued',
      as_of: new Date('2026-05-01T00:00:00Z'),
      completeness_rule_satisfied: true,
      recorded_by: 'u1',
    });
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      requestId: 'r1',
      scope: 'official',
      authenticity: 'issued',
      pending: 1,
      appealed: 0,
      omitted: 2,
    });
  });

  it('stores a null as_of when the labels carry none and is not found for an out-of-scope request', async () => {
    const { tx, svc } = setup();
    (labelTranscript as jest.Mock).mockReturnValue({ ...labels, as_of: null });
    tx.transcript_label_records.create.mockResolvedValue({ id: 'l1' });
    await svc.recordLabels('r1', T, 'u1', dto());
    expect(
      tx.transcript_label_records.create.mock.calls[0][0].data.as_of,
    ).toBeNull();
    tx.transcript_requests.findFirst.mockResolvedValue(null);
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('replays identical labels and conflicts on a differing request, scope or authenticity', async () => {
    const { prisma, svc } = setup();
    const same = {
      request_id: 'r1',
      scope: 'official',
      authenticity: 'issued',
    };
    prisma.transcript_label_records.findFirst.mockResolvedValue(same);
    await expect(svc.recordLabels('r1', T, 'u1', dto())).resolves.toBe(same);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    for (const diff of [
      { request_id: 'r2' },
      { scope: 'x' },
      { authenticity: 'x' },
    ]) {
      prisma.transcript_label_records.findFirst.mockResolvedValue({
        ...same,
        ...diff,
      });
      await expect(
        svc.recordLabels('r1', T, 'u1', dto()),
      ).rejects.toBeInstanceOf(ConflictException);
    }
  });

  it('on a unique race returns the winner, conflicts for another, reports an unknown conflict, rethrows others', async () => {
    const { tx, prisma, svc } = setup();
    tx.transcript_label_records.create.mockRejectedValue(unique());
    const same = {
      request_id: 'r1',
      scope: 'official',
      authenticity: 'issued',
    };
    prisma.transcript_label_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(same);
    await expect(svc.recordLabels('r1', T, 'u1', dto())).resolves.toBe(same);
    prisma.transcript_label_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...same, scope: 'x' });
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toThrow(
      'different labels',
    );
    prisma.transcript_label_records.findFirst.mockResolvedValue(null);
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toThrow(
      'Label intent conflicts',
    );
    tx.transcript_label_records.create.mockRejectedValue(new Error('boom'));
    await expect(svc.recordLabels('r1', T, 'u1', dto())).rejects.toThrow(
      'boom',
    );
  });
});
