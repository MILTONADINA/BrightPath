import { TertiaryExcusesService } from './tertiary-excuses.service';
import {
  actor,
  approvedRule,
  asPrisma,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const SESSION = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const EXCUSE_RULE = {
  reason_categories: ['MEDICAL', 'BEREAVEMENT'],
  denominator_effects: ['EXCLUDED'],
  minimum_evidence_required: true,
};
const excuseRow = {
  id: 'excuse-1',
  session_id: SESSION,
  learner_id: LEARNER,
  outcome: 'APPROVED',
  denominator_effect: 'EXCLUDED',
};

describe('FR-004 / US-86.3 absence excuses keep protected health evidence partitioned', () => {
  let prisma: PrismaMock;
  let service: TertiaryExcusesService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExcusesService(asPrisma(prisma));
    learnerExists(prisma);
  });

  it('FR-004 an ordinary lecturer receives only the operational outcome', async () => {
    grant(prisma, 'tertiary.attendance.projection.read');
    prisma.attendance_excuses.findFirst.mockResolvedValue(excuseRow);
    const view = await service.outcome(actor(), 'excuse-1');
    expect(Object.keys(view).sort()).toEqual(
      [
        'decision_version',
        'denominator_effect',
        'id',
        'learner_id',
        'outcome',
        'session_id',
      ].sort(),
    );
    expect(prisma.attendance_excuse_evidence.findMany).not.toHaveBeenCalled();
  });

  it('US-86.3 restricted evidence answers 404 without the reviewer capability', async () => {
    grant(
      prisma,
      'tertiary.attendance.projection.read',
      'tertiary.attendance.excuse.decide',
    );
    await expect(service.evidence(actor(), 'excuse-1')).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
  });

  it('US-86.3 a quarantined upload is listed without its reference and the read is audited', async () => {
    grant(prisma, 'tertiary.attendance.excuse.evidence.review');
    prisma.attendance_excuses.findFirst.mockResolvedValue(excuseRow);
    prisma.attendance_excuse_evidence.findMany.mockResolvedValue([
      { evidence_ref: 'clinic-note', scan_state: 'CLEAN' },
      { evidence_ref: 'unscanned-upload', scan_state: 'QUARANTINED' },
    ]);
    const view = await service.evidence(actor(), 'excuse-1');
    expect(view.evidence).toEqual([
      { scan_state: 'CLEAN', reference: 'clinic-note' },
      { scan_state: 'QUARANTINED', reference: null },
    ]);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'tertiary.excuse.evidence.read',
        }),
      }),
    );
  });

  it('FR-004 approval without the policy minimum evidence is pending evidence', async () => {
    grant(prisma, 'tertiary.attendance.excuse.decide');
    approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
    prisma.attendance_excuses.findFirst.mockResolvedValue({
      id: 'excuse-1',
      policy_rule_id: RULE,
      minimum_evidence: null,
    });
    await expect(
      service.decide(actor(), 'excuse-1', {
        intent_id: INTENT,
        outcome: 'APPROVED',
        denominator_effect: 'EXCLUDED',
        base_version: 0,
        reason: 'clinic visit',
      }),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.EVIDENCE.PENDING' });
    expect(prisma.attendance_excuse_decisions.create).not.toHaveBeenCalled();
  });

  it('FR-004 a request stores health evidence quarantined and never touches the session commit', async () => {
    grant(prisma, 'tertiary.attendance.excuse.request');
    approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
    prisma.attendance_sessions.findFirst.mockResolvedValue({ id: SESSION });
    prisma.attendance_excuses.create.mockResolvedValue({ id: 'excuse-1' });
    prisma.attendance_excuses.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValue({
        ...excuseRow,
        outcome: 'REQUESTED',
        denominator_effect: null,
      });
    await service.request(actor(), {
      intent_id: INTENT,
      session_id: SESSION,
      learner_id: LEARNER,
      policy_rule_id: RULE,
      reason_category: 'MEDICAL',
      minimum_evidence: 'self-declaration',
      health_evidence_refs: ['upload-1'],
    });
    expect(prisma.attendance_excuse_evidence.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          evidence_ref: 'upload-1',
          scan_state: 'QUARANTINED',
        }),
      ],
    });
  });
});
