import { ConflictException } from '@nestjs/common';
import {
  assertTranscriptActivationEvidenced,
  TRANSCRIPT_ACTIVATION_NOT_EVIDENCED,
  type ActivationEvidenceRunner,
} from './transcript-activation-gate.helper';
import { runActivationEvidence } from './transcript-activation-evidence.helper';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';
import { TranscriptIssuanceService } from './transcript-issuance.service';
import type { CataloguedEvidenceCase } from './transcript-activation-case-catalogue.helper';

/**
 * FR-026 / US-90.14 (BP-BLUEPRINT-0594-001): official issuance consults the
 * pre-activation evidence report and is refused (deny by default) while any case is
 * failed or not_evidenced. The refusal happens before any write.
 */

const RACE_CODES = [
  'FR026.snapshot.repeat_correction_race',
  'FR026.appeal.identity_conflict_and_publication_race',
];

const caseOf = (
  code: string,
  status: CataloguedEvidenceCase['status'],
): CataloguedEvidenceCase => ({
  code,
  status,
  detail: 'fixture',
  expected: 'fixture expected',
  signal: 'fixture signal',
  containment: 'fixture containment',
  recovery: { operator: 'fixture operator', user: 'fixture user' },
});

const runner =
  (
    status: 'ready' | 'blocked',
    cases: CataloguedEvidenceCase[],
  ): ActivationEvidenceRunner =>
  () =>
    Promise.resolve({ status, cases });

const responseOf = (error: unknown) =>
  (error as ConflictException).getResponse() as {
    code: string;
    blocking: Array<{ code: string; status: string }>;
  };

describe('FR-026 transcript activation gate', () => {
  it('FR-026 refuses 409 TRANSCRIPT.ACTIVATION.NOT_EVIDENCED against the real evidence report while the race families are not_evidenced', async () => {
    const error = await assertTranscriptActivationEvidenced().catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ConflictException);
    const body = responseOf(error);
    expect(body.code).toBe(TRANSCRIPT_ACTIVATION_NOT_EVIDENCED);
    expect(body.blocking.map((c) => c.code)).toEqual(
      expect.arrayContaining(RACE_CODES),
    );
    expect(
      body.blocking.every(
        (c) => c.status === 'not_evidenced' || c.status === 'failed',
      ),
    ).toBe(true);
  });

  it('FR-026 the gate and the read report agree: blocked report means issuance_enabled false', async () => {
    const report = await new TranscriptActivationEvidenceService().report();
    const direct = await runActivationEvidence();
    expect(report.status).toBe(direct.status);
    expect(report.status).toBe('blocked');
    expect(report.issuance_enabled).toBe(false);
  });

  it('FR-026 admits issuance only when the report is ready and every case passed', async () => {
    await expect(
      assertTranscriptActivationEvidenced(
        runner('ready', [caseOf('a', 'passed'), caseOf('b', 'passed')]),
      ),
    ).resolves.toBeUndefined();
  });

  it('FR-026 a failed case blocks issuance and is named with its recovery', async () => {
    const error = await assertTranscriptActivationEvidenced(
      runner('blocked', [caseOf('a', 'passed'), caseOf('b', 'failed')]),
    ).catch((e: unknown) => e);
    const body = responseOf(error);
    expect(body.code).toBe(TRANSCRIPT_ACTIVATION_NOT_EVIDENCED);
    expect(body.blocking).toEqual([
      expect.objectContaining({
        code: 'b',
        status: 'failed',
        recovery: { operator: 'fixture operator', user: 'fixture user' },
      }),
    ]);
  });

  it('FR-026 fails closed when a runner claims ready but a case is not_evidenced', async () => {
    await expect(
      assertTranscriptActivationEvidenced(
        runner('ready', [caseOf('a', 'passed'), caseOf('b', 'not_evidenced')]),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-026 fails closed on an empty case list or a runner that throws', async () => {
    await expect(
      assertTranscriptActivationEvidenced(runner('ready', [])),
    ).rejects.toBeInstanceOf(ConflictException);
    const thrown = await assertTranscriptActivationEvidenced(() =>
      Promise.reject(new Error('boom')),
    ).catch((e: unknown) => e);
    expect(responseOf(thrown).code).toBe(TRANSCRIPT_ACTIVATION_NOT_EVIDENCED);
  });
});

describe('FR-026 official issuance consults the gate before any write', () => {
  const setup = (replay: Record<string, unknown> | null = null) => {
    const prisma = {
      transcript_issuances: {
        findFirst: jest.fn().mockResolvedValue(replay),
        create: jest.fn(),
      },
      transcript_requests: {
        findFirst: jest.fn().mockResolvedValue({ student_id: 'student-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'principal', organization_id: null }]),
      },
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
      },
      gpa_projections: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const audit = { logAwait: jest.fn() };
    const keys = { activeSigningKey: jest.fn() };
    const documents = { issueMinimizedDocument: jest.fn() };
    const signer = { sign: jest.fn() };
    const service = new TranscriptIssuanceService(
      prisma as never,
      audit as never,
      keys as never,
      documents as never,
      signer as never,
    );
    return { service, prisma, audit, keys, documents, signer };
  };
  const caller = { userId: 'issuer-user', tenantId: 'tenant-A' } as never;
  const INTENT = '6f708192-a3b4-4c5d-8e6f-708192a3b4c5';
  const dto = {
    intent_id: INTENT,
    issuer_id: 'issuer-1',
    requested_fields: ['learner_name'],
  } as never;

  it('FR-026 an authorized new issuance is refused 409 before source reads, signing or writes', async () => {
    const { service, prisma, audit, keys, documents, signer } = setup();
    const error = await service
      .issue('tenant-A', caller, 'request-1', dto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect(responseOf(error).code).toBe(TRANSCRIPT_ACTIVATION_NOT_EVIDENCED);
    expect(prisma.transcript_requests.findFirst).toHaveBeenCalledWith({
      where: { id: 'request-1', tenant_id: 'tenant-A' },
    });
    expect(prisma.gpa_projections.findFirst).not.toHaveBeenCalled();
    expect(keys.activeSigningKey).not.toHaveBeenCalled();
    expect(documents.issueMinimizedDocument).not.toHaveBeenCalled();
    expect(signer.sign).not.toHaveBeenCalled();
    expect(prisma.transcript_issuances.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-026 the replay lookup is tenant-scoped and runs before the gate', async () => {
    const { service, prisma } = setup();
    await service.issue('tenant-A', caller, 'request-1', dto).catch(() => null);
    expect(prisma.transcript_issuances.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-A', intent_id: INTENT },
    });
  });
});
