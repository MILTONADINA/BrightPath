import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';
import { TertiaryLabelPipe } from './tertiary-label.pipe';
import { TERTIARY_BOUNDARY_CASES } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
import {
  actor,
  asPrisma,
  grant,
  INTENT,
  prismaMock,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const now = new Date('2026-11-10T12:00:00Z');
const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const CAP_EVIDENCE = 'tertiary.attendance.capture_method.evidence.record';
const CAP_BOUNDARY = 'tertiary.attendance.boundary_case.record';
const created = new Date('2026-11-10T12:30:00Z');

const evidenceDto = () => ({
  intent_id: INTENT,
  evidence_kind: 'coercion' as const,
  measured: true,
  measurement: { rate: 0.01 },
  evidence_ref: 'ev-1',
  measured_at: '2026-11-01T00:00:00Z',
  expires_at: '2027-11-01T00:00:00Z',
});
const caseDto = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  operation: 'tertiary.attendance.capture',
  case_name: TERTIARY_BOUNDARY_CASES[0],
  passed: true,
  expected_result: 'er',
  safe_signal: 'ss',
  containment: 'c',
  recovery: 'r',
  evidence_ref: 'ev',
  ...over,
});

describe('capture-method evidence and boundary-case records', () => {
  let prisma: PrismaMock;
  let service: TertiaryActivationEvidenceService;
  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryActivationEvidenceService(asPrisma(prisma));
  });

  describe('recordMethodEvidence', () => {
    it('is denied without the evidence capability and writes nothing', async () => {
      grant(prisma);
      await expect(
        service.recordMethodEvidence(
          actor(),
          'biometric.face',
          evidenceDto(),
          now,
        ),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
      expect(
        prisma.capture_method_activation_evidence.create,
      ).not.toHaveBeenCalled();
    });

    it('appends scoped evidence with the recorder and a digest, and audits it', async () => {
      grant(prisma, CAP_EVIDENCE);
      prisma.capture_method_activation_evidence.create.mockResolvedValue({
        id: 'e1',
        created_at: created,
      });
      prisma.audit_logs.create.mockResolvedValue({});
      const out = await service.recordMethodEvidence(
        actor('u1'),
        'biometric.face',
        evidenceDto(),
        now,
      );
      expect(out).toEqual({ id: 'e1', created_at: created.toISOString() });
      const data =
        prisma.capture_method_activation_evidence.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        ...scope,
        method: 'biometric.face',
        recorded_by: 'u1',
        measured_at: new Date('2026-11-01T00:00:00Z'),
        request_digest: tertiaryRequestDigest({
          method: 'biometric.face',
          ...evidenceDto(),
        }),
      });
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: 'u1',
        resource_id: 'e1',
      });
    });

    it('replays the same intent and rejects a different request for it', async () => {
      grant(prisma, CAP_EVIDENCE);
      const digest = tertiaryRequestDigest({
        method: 'biometric.face',
        ...evidenceDto(),
      });
      prisma.capture_method_activation_evidence.findFirst.mockResolvedValue({
        id: 'e1',
        created_at: created,
        request_digest: digest,
      });
      await expect(
        service.recordMethodEvidence(
          actor(),
          'biometric.face',
          evidenceDto(),
          now,
        ),
      ).resolves.toEqual({
        id: 'e1',
        created_at: created.toISOString(),
      });
      expect(
        prisma.capture_method_activation_evidence.findFirst.mock.calls[0][0]
          .where,
      ).toEqual({ ...scope, intent_id: INTENT });
      expect(
        prisma.capture_method_activation_evidence.create,
      ).not.toHaveBeenCalled();
      await expect(
        service.recordMethodEvidence(
          actor(),
          'biometric.iris',
          evidenceDto(),
          now,
        ),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });

    it('refuses evidence that expires at or before measurement', async () => {
      grant(prisma, CAP_EVIDENCE);
      await expect(
        service.recordMethodEvidence(
          actor(),
          'm',
          { ...evidenceDto(), expires_at: '2026-11-01T00:00:00Z' },
          now,
        ),
      ).rejects.toMatchObject({ code: expect.stringContaining('INVALID') });
    });
  });

  describe('recordBoundaryCase', () => {
    it('is denied without the boundary-case capability', async () => {
      grant(prisma, CAP_EVIDENCE);
      await expect(
        service.recordBoundaryCase(actor(), caseDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    });

    it('appends a scoped record (without the intent in the field spread) and audits it', async () => {
      grant(prisma, CAP_BOUNDARY);
      prisma.boundary_case_records.create.mockResolvedValue({
        id: 'b1',
        created_at: created,
      });
      prisma.audit_logs.create.mockResolvedValue({});
      const out = await service.recordBoundaryCase(actor('u1'), caseDto(), now);
      expect(out).toEqual({ id: 'b1', created_at: created.toISOString() });
      expect(
        prisma.boundary_case_records.create.mock.calls[0][0].data,
      ).toMatchObject({
        ...scope,
        operation: 'tertiary.attendance.capture',
        recorded_by: 'u1',
        intent_id: INTENT,
        request_digest: tertiaryRequestDigest(caseDto()),
      });
      expect(
        prisma.audit_logs.create.mock.calls[0][0].data.changes,
      ).toMatchObject({ passed: true });
    });

    it('replays an identical intent and rejects a changed body', async () => {
      grant(prisma, CAP_BOUNDARY);
      prisma.boundary_case_records.findFirst.mockResolvedValue({
        id: 'b1',
        created_at: created,
        request_digest: tertiaryRequestDigest(caseDto()),
      });
      await expect(
        service.recordBoundaryCase(actor(), caseDto(), now),
      ).resolves.toMatchObject({ id: 'b1' });
      expect(prisma.boundary_case_records.create).not.toHaveBeenCalled();
      await expect(
        service.recordBoundaryCase(actor(), caseDto({ passed: false }), now),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });
  });

  describe('boundaryCompleteness', () => {
    it('is denied without the capability', async () => {
      grant(prisma);
      await expect(
        service.boundaryCompleteness(actor(), 'op', now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    });

    it('names every closed case as missing when nothing is recorded', async () => {
      grant(prisma, CAP_BOUNDARY);
      await expect(
        service.boundaryCompleteness(actor(), 'op', now),
      ).resolves.toEqual({
        operation: 'op',
        complete: false,
        missing: [...TERTIARY_BOUNDARY_CASES],
      });
      expect(prisma.boundary_case_records.findFirst).toHaveBeenCalledTimes(
        TERTIARY_BOUNDARY_CASES.length,
      );
      expect(
        prisma.boundary_case_records.findFirst.mock.calls[0][0].where,
      ).toMatchObject({ ...scope, operation: 'op' });
    });

    it('is complete when the latest record of every case passed with full evidence, and a blank field keeps it incomplete', async () => {
      grant(prisma, CAP_BOUNDARY);
      const row = (name: string, over: Record<string, unknown> = {}) => ({
        case_name: name,
        passed: true,
        expected_result: 'a',
        safe_signal: 'b',
        containment: 'c',
        recovery: 'd',
        evidence_ref: 'e',
        ...over,
      });
      prisma.boundary_case_records.findFirst.mockImplementation(
        (a: { where: { case_name: string } }) =>
          Promise.resolve(row(a.where.case_name)),
      );
      await expect(
        service.boundaryCompleteness(actor(), 'op', now),
      ).resolves.toMatchObject({ complete: true, missing: [] });
      prisma.boundary_case_records.findFirst.mockImplementation(
        (a: { where: { case_name: string } }) =>
          Promise.resolve(
            row(
              a.where.case_name,
              a.where.case_name === TERTIARY_BOUNDARY_CASES[1]
                ? { recovery: '  ' }
                : {},
            ),
          ),
      );
      await expect(
        service.boundaryCompleteness(actor(), 'op', now),
      ).resolves.toMatchObject({
        complete: false,
        missing: [TERTIARY_BOUNDARY_CASES[1]],
      });
    });
  });
});

describe('TertiaryLabelPipe', () => {
  const pipe = new TertiaryLabelPipe();
  it('passes a lower-case label of 2..100 chars', () => {
    expect(pipe.transform('biometric.face')).toBe('biometric.face');
    expect(pipe.transform('a' + 'b'.repeat(99))).toHaveLength(100);
  });
  it.each([
    undefined,
    5,
    '',
    'a',
    'Upper',
    '1abc',
    'has space',
    'a' + 'b'.repeat(100),
    '../x',
  ])('rejects %p', (v) => {
    expect(() => pipe.transform(v)).toThrow(
      expect.objectContaining({ code: expect.stringContaining('INVALID') }),
    );
  });
});
