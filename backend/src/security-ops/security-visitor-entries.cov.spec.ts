import { Prisma } from '@prisma/client';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import * as vh from './security-visitor-entries.helper';
import * as ops from './security-operations.helper';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./security-visitor-entries.helper', () => ({
  ...jest.requireActual('./security-visitor-entries.helper'),
  findVisitorEntry: jest.fn(),
  latestVisitorProcedure: jest.fn(),
  expireDueVisitorEntries: jest.fn().mockResolvedValue(0),
}));
jest.mock('../common/tenant-timezone.util', () => ({
  ...jest.requireActual('../common/tenant-timezone.util'),
  resolveTenantTimezone: jest.fn().mockResolvedValue('UTC'),
}));
jest.mock('./security-operations.helper', () => ({
  ...jest.requireActual('./security-operations.helper'),
  auditSecurityOperation: jest.fn(),
}));

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' } as never;
const scope = { tenant_id: 't1', organization_id: 'o1' };
const now = new Date('2026-11-18T10:00:00Z');
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const entry = (over: object = {}) => ({
  id: 'v1',
  visitor_name: 'A',
  purpose: 'p',
  host_name: null,
  id_document_number: null,
  phone: null,
  email: null,
  procedure_version: 1,
  retention_class: 'rc',
  staff_performed_procedure: false,
  entered_at: now,
  expires_at: now,
  exited_at: null,
  expired_at: null,
  created_at: now,
  request_digest: 'd',
  ...over,
});

function build() {
  const prisma = {
    $transaction: jest.fn(),
    security_visitor_entry_events: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const service = new SecurityVisitorEntriesService(prisma as never);
  jest
    .spyOn(service as never, 'view' as never)
    .mockImplementation(((_a: unknown, e: { id: string }) => ({
      viewed: e.id,
    })) as never);
  return { prisma, service };
}

describe('SecurityVisitorEntriesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (vh.findVisitorEntry as jest.Mock).mockReset();
    (vh.latestVisitorProcedure as jest.Mock).mockReset();
  });

  it('register: a concurrent registration returns the winner only for the same body', async () => {
    const dto = { id: 'v1', visitor_name: 'A', purpose: 'p' } as never;
    const digest = ops.securityIntentDigest(
      'security.visitor.register',
      actor,
      dto,
    );
    const { prisma, service } = build();
    (vh.findVisitorEntry as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(entry({ request_digest: digest }));
    (vh.latestVisitorProcedure as jest.Mock).mockResolvedValue({
      version: 1,
      requiredFields: [],
      retentionClass: 'rc',
      retention_class: 'rc',
      dayBoundaryMinutes: 0,
    });
    prisma.$transaction.mockRejectedValue(dup());
    await expect(service.register(actor, dto, now)).resolves.toEqual({
      viewed: 'v1',
    });
    (vh.findVisitorEntry as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(service.register(actor, dto, now)).rejects.toBeDefined();
    (vh.findVisitorEntry as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(entry({ request_digest: 'different' }));
    await expect(service.register(actor, dto, now)).rejects.toBeDefined();
    const err = new Error('db');
    (vh.findVisitorEntry as jest.Mock).mockReset().mockResolvedValue(null);
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.register(actor, dto, now)).rejects.toBe(err);
  });

  it('exit: unknown entries are not found, exited ones replay, expired ones are closed', async () => {
    const { prisma, service } = build();
    (vh.findVisitorEntry as jest.Mock).mockResolvedValueOnce(null);
    await expect(
      service.exit(actor, 'v1', { intent_id: 'i' } as never, now),
    ).rejects.toBeDefined();
    (vh.findVisitorEntry as jest.Mock).mockResolvedValueOnce(
      entry({ exited_at: now }),
    );
    await expect(
      service.exit(actor, 'v1', { intent_id: 'i' } as never, now),
    ).resolves.toEqual({ viewed: 'v1' });
    (vh.findVisitorEntry as jest.Mock).mockResolvedValueOnce(
      entry({ expired_at: now }),
    );
    await expect(
      service.exit(actor, 'v1', { intent_id: 'i' } as never, now),
    ).rejects.toMatchObject({ code: ErrorCode.SECURITY_VISITOR_ENTRY_CLOSED });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(vh.expireDueVisitorEntries).toHaveBeenCalledWith(prisma, actor, now);
  });

  it('exit: a lost compare-and-set writes no event or audit and re-reads the entry', async () => {
    const { prisma, service } = build();
    const tx = {
      security_visitor_entries: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      security_visitor_entry_events: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    (vh.findVisitorEntry as jest.Mock)
      .mockResolvedValueOnce(entry())
      .mockResolvedValueOnce(entry({ exited_at: now }));
    await expect(
      service.exit(actor, 'v1', { intent_id: 'i' } as never, now),
    ).resolves.toEqual({ viewed: 'v1' });
    expect(
      tx.security_visitor_entries.updateMany.mock.calls[0][0].where,
    ).toEqual({ ...scope, id: 'v1', exited_at: null, expired_at: null });
    expect(tx.security_visitor_entry_events.create).not.toHaveBeenCalled();
    expect(ops.auditSecurityOperation).not.toHaveBeenCalled();
    (vh.findVisitorEntry as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce(entry())
      .mockResolvedValueOnce(null);
    await expect(
      service.exit(actor, 'v1', { intent_id: 'i' } as never, now),
    ).rejects.toBeDefined();
  });

  it('correct: unknown entry, replayed intent and a different-operation intent', async () => {
    const { prisma, service } = build();
    (vh.findVisitorEntry as jest.Mock).mockResolvedValueOnce(null);
    await expect(
      service.correct(
        actor,
        'v1',
        { intent_id: 'i', reason: 'r' } as never,
        now,
      ),
    ).rejects.toBeDefined();
    const dto = { intent_id: 'i', reason: 'r', purpose: 'new' } as never;
    const digest = ops.securityIntentDigest('security.visitor.correct', actor, {
      id: 'v1',
      ...(dto as object),
    });
    (vh.findVisitorEntry as jest.Mock).mockResolvedValue(entry());
    prisma.security_visitor_entry_events.findFirst.mockResolvedValueOnce({
      request_digest: digest,
    });
    await expect(service.correct(actor, 'v1', dto, now)).resolves.toEqual({
      viewed: 'v1',
    });
    prisma.security_visitor_entry_events.findFirst.mockResolvedValueOnce({
      request_digest: null,
    });
    await expect(service.correct(actor, 'v1', dto, now)).rejects.toBeDefined();
    expect(
      prisma.security_visitor_entry_events.findFirst.mock.calls[0][0].where,
    ).toEqual({ ...scope, intent_id: 'i' });
  });

  it('correct: refuses identity fields the procedure does not require; tolerates a duplicate race', async () => {
    const { prisma, service } = build();
    (vh.findVisitorEntry as jest.Mock).mockResolvedValue(entry());
    (vh.latestVisitorProcedure as jest.Mock).mockResolvedValue({
      version: 1,
      requiredFields: [],
    });
    await expect(
      service.correct(
        actor,
        'v1',
        { intent_id: 'i', reason: 'r', phone: '+254700' } as never,
        now,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SECURITY_VISITOR_FIELD_NOT_PERMITTED,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.$transaction.mockRejectedValueOnce(dup());
    await expect(
      service.correct(
        actor,
        'v1',
        { intent_id: 'i2', reason: 'r', purpose: 'x' } as never,
        now,
      ),
    ).resolves.toEqual({ viewed: 'v1' });
    const err = new Error('db');
    prisma.$transaction.mockRejectedValueOnce(err);
    await expect(
      service.correct(
        actor,
        'v1',
        { intent_id: 'i3', reason: 'r', purpose: 'x' } as never,
        now,
      ),
    ).rejects.toBe(err);
  });
});

describe('visitor entry helpers', () => {
  const real = jest.requireActual('./security-visitor-entries.helper');

  it('corrections keep trimmed non-empty fields and allow identity fields only when required', () => {
    expect(
      real.visitorCorrectionChanges(
        { purpose: '  new ', host_name: ' ' },
        null,
      ),
    ).toEqual({ ok: true, changes: { purpose: 'new' } });
    expect(
      real.visitorCorrectionChanges(
        { phone: '1' },
        { version: 1, requiredFields: ['phone'] },
      ),
    ).toEqual({ ok: true, changes: { phone: '1' } });
    expect(real.visitorCorrectionChanges({ phone: '1' }, null)).toEqual({
      ok: false,
      fields: ['phone'],
    });
  });

  it('projection applies corrections in time order for the same entry only', () => {
    const view = real.projectVisitorEntry(
      entry({ phone: '123' }),
      [
        {
          entry_id: 'v1',
          occurred_at: new Date(2),
          changes: { purpose: 'second' },
        },
        {
          entry_id: 'v1',
          occurred_at: new Date(1),
          changes: { purpose: 'first', host_name: 'H' },
        },
        {
          entry_id: 'other',
          occurred_at: new Date(3),
          changes: { purpose: 'foreign' },
        },
        { entry_id: 'v1', occurred_at: new Date(4), changes: null },
      ],
      now,
    );
    expect(view).toMatchObject({
      purpose: 'second',
      host_name: 'H',
      phone: '123',
      corrections: 3,
    });
  });
});
