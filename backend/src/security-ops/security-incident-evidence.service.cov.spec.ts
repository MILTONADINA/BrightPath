import { Prisma } from '@prisma/client';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import * as ev from './security-incident-evidence.helper';
import * as ops from './security-operations.helper';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./security-incident-evidence.helper', () => ({
  ...jest.requireActual('./security-incident-evidence.helper'),
  assertNoIncidentInference: jest.fn(),
  authorizeEvidenceRead: jest.fn().mockResolvedValue({ role: 'reporter' }),
  findIncidentInSchool: jest.fn(),
  incidentSummary: jest.fn((row: { id: string }) => ({ summary: row.id })),
  latestRetentionPolicy: jest
    .fn()
    .mockResolvedValue({ retention_class: 'rc1' }),
}));
jest.mock('./security-operations.helper', () => ({
  ...jest.requireActual('./security-operations.helper'),
  auditSecurityOperation: jest.fn(),
}));

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' } as never;
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const scope = { tenant_id: 't1', organization_id: 'o1' };
const recordDto = {
  id: 'inc1',
  incident_type: 'x',
  severity: 'low',
  title: 't',
  description: 'd',
  location: 'l',
} as never;
const appendDto = {
  description: 'd2',
  reason: 'fix',
  intent_id: 'i1',
} as never;

function build(over: Record<string, unknown> = {}) {
  const prisma = {
    security_incidents: { findFirst: jest.fn().mockResolvedValue(null) },
    security_incident_evidence_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn(),
    ...over,
  };
  return {
    prisma,
    service: new SecurityIncidentEvidenceService(prisma as never),
  };
}

describe('SecurityIncidentEvidenceService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('record: refuses collection when no lawful retention class is configured', async () => {
    (ev.latestRetentionPolicy as jest.Mock).mockResolvedValueOnce(null);
    const { prisma, service } = build();
    await expect(service.record(actor, recordDto)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_RETENTION_UNCONFIGURED,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.security_incidents.findFirst.mock.calls[0][0].where).toEqual({
      id: 'inc1',
      ...scope,
    });
  });

  it('record: returns the summary of an existing incident, or the race winner', async () => {
    const existing = build({
      security_incidents: {
        findFirst: jest.fn().mockResolvedValue({ id: 'inc1' }),
      },
    });
    await expect(existing.service.record(actor, recordDto)).resolves.toEqual({
      summary: 'inc1',
    });
    const raced = build();
    raced.prisma.$transaction.mockRejectedValue(dup());
    (ev.findIncidentInSchool as jest.Mock).mockResolvedValue({ id: 'winner' });
    await expect(raced.service.record(actor, recordDto)).resolves.toEqual({
      summary: 'winner',
    });
    const other = build();
    const err = new Error('db');
    other.prisma.$transaction.mockRejectedValue(err);
    await expect(other.service.record(actor, recordDto)).rejects.toBe(err);
  });

  it('appendEvidence: a replayed intent for another incident is not found', async () => {
    (ev.findIncidentInSchool as jest.Mock).mockResolvedValue({ id: 'inc1' });
    const { prisma, service } = build();
    prisma.security_incident_evidence_versions.findFirst.mockResolvedValue({
      incident_id: 'other',
      version: 2,
      request_digest: 'x',
    });
    await expect(
      service.appendEvidence(actor, 'inc1', appendDto),
    ).rejects.toBeDefined();
    expect(
      prisma.security_incident_evidence_versions.findFirst.mock.calls[0][0]
        .where,
    ).toEqual({ ...scope, intent_id: 'i1' });
  });

  it('appendEvidence: replay of the same intent returns its version', async () => {
    (ev.findIncidentInSchool as jest.Mock).mockResolvedValue({ id: 'inc1' });
    const { prisma, service } = build();
    const digest = ops.securityIntentDigest(
      'security.incident.evidence_append',
      actor,
      { incidentId: 'inc1', ...(appendDto as object) },
    );
    prisma.security_incident_evidence_versions.findFirst.mockResolvedValue({
      incident_id: 'inc1',
      version: 3,
      request_digest: digest,
    });
    await expect(
      service.appendEvidence(actor, 'inc1', appendDto),
    ).resolves.toEqual({ incident_id: 'inc1', version: 3 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('appendEvidence: a concurrent append is a sync conflict; other failures propagate', async () => {
    (ev.findIncidentInSchool as jest.Mock).mockResolvedValue({ id: 'inc1' });
    const { prisma, service } = build();
    prisma.security_incident_evidence_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 4 });
    prisma.$transaction.mockRejectedValue(dup());
    await expect(
      service.appendEvidence(actor, 'inc1', appendDto),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    const err = new Error('db');
    prisma.security_incident_evidence_versions.findFirst.mockResolvedValue(
      null,
    );
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.appendEvidence(actor, 'inc1', appendDto)).rejects.toBe(
      err,
    );
  });

  it('appendEvidence: appends the next version after the latest one', async () => {
    (ev.findIncidentInSchool as jest.Mock).mockResolvedValue({ id: 'inc1' });
    const { prisma, service } = build();
    prisma.security_incident_evidence_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 4 });
    const tx = { security_incident_evidence_versions: { create: jest.fn() } };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await expect(
      service.appendEvidence(actor, 'inc1', appendDto),
    ).resolves.toEqual({ incident_id: 'inc1', version: 5 });
    expect(
      tx.security_incident_evidence_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      ...scope,
      incident_id: 'inc1',
      version: 5,
      persons_involved: [],
      witnesses: [],
      typed_references: [],
    });
  });
});
