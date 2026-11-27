import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';
import {
  CAPTURE_METHOD_EVIDENCE_KINDS,
  TERTIARY_BOUNDARY_CASES,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  actor,
  asPrisma,
  grant,
  INTENT,
  prismaMock,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const now = new Date('2026-11-10T12:00:00Z');
const later = new Date('2027-11-10T12:00:00Z');

describe('FR-010 / US-86.9 capture-method harm is measured before activation', () => {
  let prisma: PrismaMock;
  let service: TertiaryActivationEvidenceService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryActivationEvidenceService(asPrisma(prisma));
    grant(
      prisma,
      'tertiary.attendance.capture_method.evidence.record',
      'tertiary.attendance.boundary_case.record',
    );
  });

  it('FR-010 no measured evidence keeps the method unavailable and names every missing kind', async () => {
    const view = await service.methodActivation(
      actor(),
      'biometric.fingerprint',
      now,
    );
    expect(view).toEqual({
      method: 'biometric.fingerprint',
      activatable: false,
      missing: [...CAPTURE_METHOD_EVIDENCE_KINDS],
      stale: [],
      accessible_path_preserved: true,
    });
  });

  it('US-86.9 one stale kind blocks only this method and is named exactly', async () => {
    prisma.capture_method_activation_evidence.findFirst.mockImplementation(
      (args: { where: { evidence_kind: string } }) =>
        Promise.resolve({
          evidence_kind: args.where.evidence_kind,
          measured: true,
          expires_at: args.where.evidence_kind === 'coercion' ? now : later,
        }),
    );
    const view = await service.methodActivation(actor(), 'biometric.face', now);
    expect(view).toMatchObject({
      activatable: false,
      missing: [],
      stale: ['coercion'],
    });
    expect(
      prisma.capture_method_activation_evidence.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          measured: true,
          method: 'biometric.face',
        }),
      }),
    );
  });

  it('US-86.9 evidence whose expiry precedes measurement is refused', async () => {
    await expect(
      service.recordMethodEvidence(
        actor(),
        'biometric.face',
        {
          intent_id: INTENT,
          evidence_kind: 'coercion',
          measured: true,
          measurement: {},
          evidence_ref: 'study-1',
          measured_at: '2026-11-10T00:00:00Z',
          expires_at: '2026-11-09T00:00:00Z',
        },
        now,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
  });
});

describe('FR-011 / US-86.10 boundary cases are verified before activation', () => {
  let prisma: PrismaMock;
  let service: TertiaryActivationEvidenceService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryActivationEvidenceService(asPrisma(prisma));
    grant(prisma, 'tertiary.attendance.boundary_case.record');
  });

  it('FR-011 no records means incomplete with every named case missing', async () => {
    await expect(
      service.boundaryCompleteness(actor(), 'eligibility.decide', now),
    ).resolves.toEqual({
      operation: 'eligibility.decide',
      complete: false,
      missing: [...TERTIARY_BOUNDARY_CASES],
    });
  });

  it('US-86.10 the latest record of a case must pass for completeness', async () => {
    prisma.boundary_case_records.findFirst.mockImplementation(
      (args: { where: { case_name: string } }) =>
        Promise.resolve({
          case_name: args.where.case_name,
          passed: args.where.case_name !== 'device_loss',
          expected_result: 'denied',
          safe_signal: 'counter',
          containment: 'disabled',
          recovery: 'retry',
          evidence_ref: 'run-1',
        }),
    );
    await expect(
      service.boundaryCompleteness(actor(), 'eligibility.decide', now),
    ).resolves.toMatchObject({
      complete: false,
      missing: ['device_loss'],
    });
  });

  it('US-86.10 recording without the capability grant is refused', async () => {
    grant(prisma);
    await expect(
      service.recordBoundaryCase(
        actor(),
        {
          intent_id: INTENT,
          operation: 'eligibility.decide',
          case_name: 'wrong_tenant',
          passed: true,
          expected_result: 'x',
          safe_signal: 'x',
          containment: 'x',
          recovery: 'x',
          evidence_ref: 'x',
        },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
  });
});
