import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesAttendanceExportsService } from './attendance-exports.service';
import * as policy from './attendance-export-policy.helper';
import { parseExportPeriod } from './attendance-export-source.helper';
import { toAttendanceExportView } from './attendance-export-view.helper';
import { generateAttendanceExport } from './attendance-export-write.helper';
import { writeRecordAudit } from '../record-boundary-common.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
  writeRecordAudit: jest.fn(),
}));
jest.mock('./attendance-export-policy.helper', () => ({
  ...jest.requireActual('./attendance-export-policy.helper'),
  isAttendanceExportGenerationApproved: jest.fn(() => true),
}));
jest.mock('./attendance-export-source.helper', () => ({
  parseExportPeriod: jest.fn(() => ({ from: 'f', to: 't' })),
}));
jest.mock('./attendance-export-view.helper', () => ({
  ...jest.requireActual('./attendance-export-view.helper'),
  toAttendanceExportView: jest.fn((row) => ({ view: row })),
}));
jest.mock('./attendance-export-write.helper');

const TENANT = 't-1';
const SCHOOL = 's-1';
const caller = { tenantWide: false, organizationIds: [SCHOOL] } as never;
const dto = {
  intent_id: 'i-1',
  cohort_id: 'c-1',
  period_from: '2026-01-01',
  period_to: '2026-02-01',
} as never;

function setup() {
  const prisma = {
    classes: { findFirst: jest.fn() },
    attendance_exports: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn({ tx: true })),
  };
  return {
    prisma,
    svc: new RecordBoundariesAttendanceExportsService(prisma as never),
  };
}

function uniqueError() {
  return new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('RecordBoundariesAttendanceExportsService.generate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (policy.isAttendanceExportGenerationApproved as jest.Mock).mockReturnValue(
      true,
    );
  });

  it('refuses before any domain read while generation is denied', () => {
    (policy.isAttendanceExportGenerationApproved as jest.Mock).mockReturnValue(
      false,
    );
    const { svc, prisma } = setup();
    expect(() => svc.generate('a', TENANT, caller, dto)).toThrow();
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('answers 404 when the cohort is absent, predicating on tenant', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(svc.generate('a', TENANT, caller, dto)).rejects.toMatchObject({
      code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    });
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: TENANT },
      select: { organization_id: true },
    });
  });

  it('answers the same 404 for a cohort in a school outside the caller scope', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: 'other' });
    await expect(svc.generate('a', TENANT, caller, dto)).rejects.toMatchObject({
      code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND,
    });
    expect(generateAttendanceExport).not.toHaveBeenCalled();
  });

  it('replays a stored intent without generating again', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    const { recordIntentDigest } = jest.requireActual(
      '../record-boundary-common.helper',
    );
    const { RECORD_BOUNDARY_OPERATIONS } = jest.requireActual(
      '../../common/capabilities/record-boundaries.capabilities',
    );
    const digest = recordIntentDigest(
      RECORD_BOUNDARY_OPERATIONS.ATTENDANCE_EXPORT_GENERATE,
      dto,
    );
    const stored = { id: 'e-1', intent_digest: digest };
    prisma.attendance_exports.findFirst.mockResolvedValue(stored);
    expect(await svc.generate('a', TENANT, caller, dto)).toEqual({
      view: stored,
    });
    expect(prisma.attendance_exports.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, intent_id: 'i-1' },
      }),
    );
    expect(generateAttendanceExport).not.toHaveBeenCalled();
  });

  it('refuses a reused intent key carrying a different request', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.attendance_exports.findFirst.mockResolvedValue({
      id: 'e-1',
      intent_digest: 'different',
    });
    await expect(svc.generate('a', TENANT, caller, dto)).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('generates one export in a serializable transaction', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.attendance_exports.findFirst.mockResolvedValue(null);
    (generateAttendanceExport as jest.Mock).mockResolvedValue({ id: 'new' });
    expect(await svc.generate('actor', TENANT, caller, dto)).toEqual({
      view: { id: 'new' },
    });
    expect(parseExportPeriod).toHaveBeenCalledWith('2026-01-01', '2026-02-01');
    expect(generateAttendanceExport).toHaveBeenCalledWith(
      { tx: true },
      expect.objectContaining({
        actorId: 'actor',
        scope: { tenantId: TENANT, organizationId: SCHOOL },
        period: { from: 'f', to: 't' },
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: 'Serializable' }),
    );
  });

  it('returns the winner of a lost race on the same intent', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    const { recordIntentDigest } = jest.requireActual(
      '../record-boundary-common.helper',
    );
    const { RECORD_BOUNDARY_OPERATIONS } = jest.requireActual(
      '../../common/capabilities/record-boundaries.capabilities',
    );
    const digest = recordIntentDigest(
      RECORD_BOUNDARY_OPERATIONS.ATTENDANCE_EXPORT_GENERATE,
      dto,
    );
    const winner = { id: 'w', intent_digest: digest };
    prisma.attendance_exports.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    (generateAttendanceExport as jest.Mock).mockRejectedValue(uniqueError());
    expect(await svc.generate('a', TENANT, caller, dto)).toEqual({
      view: winner,
    });
  });

  it('rethrows a unique violation that no intent explains', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.attendance_exports.findFirst.mockResolvedValue(null);
    const err = uniqueError();
    (generateAttendanceExport as jest.Mock).mockRejectedValue(err);
    await expect(svc.generate('a', TENANT, caller, dto)).rejects.toBe(err);
  });

  it('rethrows non-unique write failures without a second lookup', async () => {
    const { svc, prisma } = setup();
    prisma.classes.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    prisma.attendance_exports.findFirst.mockResolvedValue(null);
    (generateAttendanceExport as jest.Mock).mockRejectedValue(
      new Error('db down'),
    );
    await expect(svc.generate('a', TENANT, caller, dto)).rejects.toThrow(
      'db down',
    );
    expect(prisma.attendance_exports.findFirst).toHaveBeenCalledTimes(1);
  });
});

describe('RecordBoundariesAttendanceExportsService.retrieve', () => {
  const row = {
    id: 'e-1',
    organization_id: SCHOOL,
    cohort_id: 'c-1',
    purpose: 'audit',
    artifact_digest: 'ad',
  };
  beforeEach(() => jest.clearAllMocks());

  it('answers 404 for an absent export, predicating on tenant', async () => {
    const { svc, prisma } = setup();
    prisma.attendance_exports.findFirst.mockResolvedValue(null);
    await expect(
      svc.retrieve('a', TENANT, caller, 'e-1', 'audit'),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    expect(prisma.attendance_exports.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'e-1', tenant_id: TENANT } }),
    );
  });

  it('answers the same 404 when the purpose differs', async () => {
    const { svc, prisma } = setup();
    prisma.attendance_exports.findFirst.mockResolvedValue(row);
    await expect(
      svc.retrieve('a', TENANT, caller, 'e-1', 'marketing'),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    expect(writeRecordAudit).not.toHaveBeenCalled();
  });

  it('answers the same 404 when the caller scope does not cover the school', async () => {
    const { svc, prisma } = setup();
    prisma.attendance_exports.findFirst.mockResolvedValue({
      ...row,
      organization_id: 'other',
    });
    await expect(
      svc.retrieve('a', TENANT, caller, 'e-1', 'audit'),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
  });

  it('answers 404 when the cohort no longer exists in that school', async () => {
    const { svc, prisma } = setup();
    prisma.attendance_exports.findFirst.mockResolvedValue(row);
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(
      svc.retrieve('a', TENANT, caller, 'e-1', 'audit'),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: 'c-1', tenant_id: TENANT, organization_id: SCHOOL },
      select: { id: true },
    });
    expect(writeRecordAudit).not.toHaveBeenCalled();
  });

  it('audits the retrieval and returns the view', async () => {
    const { svc, prisma } = setup();
    prisma.attendance_exports.findFirst.mockResolvedValue(row);
    prisma.classes.findFirst.mockResolvedValue({ id: 'c-1' });
    expect(await svc.retrieve('actor', TENANT, caller, 'e-1', 'audit')).toEqual(
      {
        view: row,
      },
    );
    expect(writeRecordAudit).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: TENANT,
        organizationId: SCHOOL,
        actorId: 'actor',
        action: 'attendance_export.retrieve',
        resourceId: 'e-1',
        changes: { purpose: 'audit', artifact_digest: 'ad' },
      }),
    );
    expect(toAttendanceExportView).toHaveBeenCalledWith(row);
  });
});
