jest.mock('../common/capabilities/tertiary-attendance.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/tertiary-attendance.capabilities',
  );
  return {
    ...actual,
    // Simulates an approved grant: 'lecturer' may issue QR challenges.
    holdsTertiaryAttendanceCapability: (
      roles: readonly string[],
      cap: string,
    ) => cap === 'tertiary.attendance.qr.issue' && roles.includes('lecturer'),
  };
});
jest.mock('./tertiary-attendance-evidence-flow.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-evidence-flow.helper'),
  // Simulates every biometric prerequisite approved, to prove the routes still fail closed.
  assertBiometricActivation: jest.fn(),
}));

import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { TertiaryAttendanceEvidenceService } from './tertiary-attendance-evidence.service';
import type {
  EvidenceActor,
  TertiaryAttendanceEvidenceStore,
} from './tertiary-attendance-evidence-flow.helper';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';

const T = 't-1';
const ORG = 'org-1';
const KEY = 'idem-key-0001';
const lecturer: EvidenceActor = {
  actorId: 'lec-1',
  tenantId: T,
  roles: ['lecturer'],
  roleScope: { tenantWide: false, organizationIds: [ORG] },
};

function setup() {
  const admission = {
    assertAdmitted: jest.fn(),
  } as unknown as TertiaryAttendanceAdmissionService;
  const store = {
    issueQrChallenge: jest.fn((_s, _id, c) => Promise.resolve(c)),
    // The caller is the assigned lecturer unless a case says otherwise.
    isAssignedLecturer: jest.fn().mockResolvedValue(true),
  };
  const evidence = {
    qrIssueContext: jest.fn(),
    nfcCard: jest.fn(),
    revokeNfcCard: jest.fn(),
  };
  const svc = new TertiaryAttendanceEvidenceService(
    admission,
    store as unknown as TertiaryAttendanceStore,
    evidence as unknown as TertiaryAttendanceEvidenceStore,
  );
  return { svc, store, evidence };
}

describe('TertiaryAttendanceEvidenceService (approved configuration)', () => {
  it('issues and persists a QR challenge in the caller school scope', async () => {
    const s = setup();
    s.evidence.qrIssueContext.mockResolvedValue({
      offeringId: 'off-1',
      issuerAssigned: true,
      sessionActive: true,
      challengeTtlSeconds: 60,
    });
    const view = await s.svc.issueQrChallenge(
      lecturer,
      's-1',
      { intent_id: 'i-1', organization_id: ORG },
      KEY,
    );
    expect(view).toMatchObject({ session_id: 's-1', offering_id: 'off-1' });
    expect(s.store.issueQrChallenge).toHaveBeenCalledWith(
      { tenantId: T, organizationId: ORG },
      's-1',
      expect.objectContaining({ issuerId: 'lec-1' }),
    );
  });

  it('hides a session with no issue context and a school outside scope as 404', async () => {
    const s = setup();
    s.evidence.qrIssueContext.mockResolvedValue(null);
    await expect(
      s.svc.issueQrChallenge(
        lecturer,
        's-1',
        { intent_id: 'i-1', organization_id: ORG },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    await expect(
      s.svc.issueQrChallenge(
        lecturer,
        's-1',
        { intent_id: 'i-1', organization_id: 'org-other' },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(s.evidence.qrIssueContext).toHaveBeenCalledTimes(1);
  });

  it('an unknown NFC card is opaque 404 and nothing is revoked', async () => {
    const s = setup();
    s.evidence.nfcCard.mockResolvedValue(null);
    await expect(
      s.svc.revokeNfcCard(
        lecturer,
        'card-1',
        { intent_id: 'i-1', organization_id: ORG, reason: 'lost' },
        KEY,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(s.evidence.revokeNfcCard).not.toHaveBeenCalled();
  });

  it('biometric enrolment still fails closed: no lecturer is assigned to an enrolment', async () => {
    await expect(
      setup().svc.enrolBiometric(lecturer, {} as never, KEY),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
    });
  });

  it('a biometric match never commits attendance and is rejected while no enrolment is current', async () => {
    const out = await setup().svc.matchBiometric(
      lecturer,
      { matched: true, organization_id: ORG, session_id: 's-1' } as never,
      KEY,
    );
    expect(out).toEqual({
      commits_attendance: false,
      retain_evidence: true,
      reject: true,
      reason: 'enrolment_revoked',
    });
  });
});
