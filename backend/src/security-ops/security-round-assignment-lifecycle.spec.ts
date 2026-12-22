import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import {
  LifecycleDb,
  ACTOR,
  NOW,
  NEXT_ID,
} from './security-governed-lifecycle.spec-helper';
import { seedProfile, SCHOOL_B } from './security-ops-fake-db.spec-helper';
import type { RoundAssignmentIssue } from './security-round-assignment-lifecycle.helper';

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OFFICER = id(1);
const REPLACEMENT = id(2);
const issue: RoundAssignmentIssue = {
  id: id(3),
  roundId: id(4),
  officerId: OFFICER,
  windowStart: '2026-12-22T08:00:00Z',
  windowEnd: '2026-12-22T10:00:00Z',
  requiredCheckpoints: ['Gate A'],
  completionRule: {
    requireLocationFix: true,
    requireCaptureInWindow: true,
    allowLate: false,
  },
  reasonReference: 'school-round-plan-1',
  evidenceReference: 'round-plan-evidence-1',
};
const revoke = {
  id: id(5),
  assignmentId: issue.id,
  reasonReference: 'school-revocation-1',
  evidenceReference: 'revocation-evidence-1',
};
const observation = {
  id: id(6),
  checkpoint: 'Gate A',
  captured_at: NOW.toISOString(),
  location_present: true,
};
function fixture() {
  const db = new LifecycleDb();
  for (const userId of [ACTOR.userId, OFFICER, REPLACEMENT])
    seedProfile(db, userId);
  const source = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  return {
    db,
    source,
    service: new SecurityRoundAssignmentLifecycleService(db as never, source),
    rounds: new SecurityRoundObservationsService(db as never),
  };
}
const code = (value: string) => ({ response: { code: value } });

describe('J130 additive school-appointed round authority', () => {
  it('issues immutable authority, binds retry to actor/body, and records reason and provenance', async () => {
    const { service, source, db } = fixture();
    const first = await service.issue(ACTOR, issue, NOW);
    expect(first.assignment).toMatchObject({
      officer_id: OFFICER,
      created_by: ACTOR.userId,
      required_checkpoints: ['Gate A'],
    });
    expect((await service.issue(ACTOR, issue, NOW)).replayed).toBe(true);
    expect(db.rows('security_round_assignments')).toHaveLength(1);
    expect(db.rows('audit_logs')[0].changes).toMatchObject({
      reason_reference: issue.reasonReference,
      evidence_reference: issue.evidenceReference,
    });
    expect(source.isNamedApprover).toHaveBeenCalledWith(
      ACTOR.schoolId,
      'security_round_assignments',
      ACTOR.userId,
    );
    await expect(
      service.issue(ACTOR, { ...issue, evidenceReference: 'changed' }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    await expect(
      service.issue(ACTOR, { ...issue, id: NEXT_ID }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
  });

  it('revokes by append, refuses fresh offline sync AND duplicate replay, hides preload, retains original history', async () => {
    const { service, db, rounds } = fixture();
    await service.issue(ACTOR, issue, NOW);
    const officer = { ...ACTOR, userId: OFFICER };
    await rounds.record(officer, issue.roundId, observation, NOW);
    const original = structuredClone(db.rows('security_round_assignments'));
    await service.revoke(ACTOR, revoke, NOW);
    expect((await service.revoke(ACTOR, revoke, NOW)).replayed).toBe(true);
    for (const dto of [observation, { ...observation, id: id(7) }]) {
      await expect(
        rounds.record(officer, issue.roundId, dto, NOW),
      ).rejects.toMatchObject({ code: 'SYNC.PRELOAD.SCOPE_REVOKED' });
    }
    await expect(rounds.get(officer, issue.roundId)).rejects.toMatchObject({
      code: 'SYNC.PRELOAD.SCOPE_REVOKED',
    });
    expect((await rounds.listOwnAssignments(officer, {})).data).toEqual([]);
    expect(db.rows('security_round_assignments')).toEqual(original);
    expect(db.rows('security_round_observations')).toHaveLength(1);
    expect(db.rows('security_round_assignment_revocations')).toHaveLength(1);
    await expect(
      service.revoke(ACTOR, { ...revoke, id: id(8) }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    await expect(
      service.revoke(ACTOR, { ...revoke, evidenceReference: 'changed' }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
  });

  it('atomically reassigns with a new immutable row, current authority and actor-bound paired retry', async () => {
    const { service, db, rounds } = fixture();
    await service.issue(ACTOR, issue, NOW);
    const replacement = { ...issue, id: id(10), officerId: REPLACEMENT };
    const result = await service.reassign(ACTOR, revoke, replacement, NOW);
    expect(result.assignment.assignment.officer_id).toBe(REPLACEMENT);
    expect(
      (await service.reassign(ACTOR, revoke, replacement, NOW)).assignment
        .replayed,
    ).toBe(true);
    expect(db.rows('security_round_assignments')).toHaveLength(2);
    expect(db.rows('security_round_assignment_revocations')).toHaveLength(1);
    expect(
      (
        await rounds.record(
          { ...ACTOR, userId: REPLACEMENT },
          issue.roundId,
          observation,
          NOW,
        )
      ).outcome,
    ).toBe('recorded');
    await expect(
      service.reassign(
        ACTOR,
        { ...revoke, evidenceReference: 'changed' },
        replacement,
        NOW,
      ),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
  });

  it('does not turn an independent revoke into an unrelated reassignment retry', async () => {
    const { service, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    await service.revoke(ACTOR, revoke, NOW);
    await expect(
      service.reassign(
        ACTOR,
        revoke,
        { ...issue, id: id(10), officerId: REPLACEMENT },
        NOW,
      ),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    expect(db.rows('security_round_assignments')).toHaveLength(1);
  });

  it('rolls back both reassignment halves when the replacement or audit fails, then safely retries', async () => {
    const { service, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    await expect(
      service.reassign(ACTOR, revoke, { ...issue, id: id(10) }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_STALE_OR_REUSED'));
    expect(db.rows('security_round_assignment_revocations')).toHaveLength(0);
    const original = db.rows('audit_logs').length;
    // Failure injection is a failing transaction boundary, not fake persistence proof.
    const audit = Reflect.get(db, 'audit_logs') as {
      create: (args: object) => Promise<unknown>;
    };
    const spy = jest
      .spyOn(audit, 'create')
      .mockRejectedValue(new Error('audit unavailable'));
    await expect(service.revoke(ACTOR, revoke, NOW)).rejects.toThrow(
      'audit unavailable',
    );
    expect(db.rows('security_round_assignment_revocations')).toHaveLength(0);
    spy.mockRestore();
    expect(db.rows('audit_logs')).toHaveLength(original);
    await service.revoke(ACTOR, revoke, NOW);
  });

  it('serializes revocation before a waiting offline write', async () => {
    const { service, rounds, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    const results = await Promise.allSettled([
      service.revoke(ACTOR, revoke, NOW),
      rounds.record(
        { ...ACTOR, userId: OFFICER },
        issue.roundId,
        observation,
        NOW,
      ),
    ]);
    expect(results[0].status).toBe('fulfilled');
    expect(results[1]).toMatchObject({
      status: 'rejected',
      reason: { code: 'SYNC.PRELOAD.SCOPE_REVOKED' },
    });
    expect(db.rows('security_round_observations')).toHaveLength(0);
  });

  it('refuses absent or revoked approvers, self decisions and foreign or missing principals', async () => {
    const { service, source, db } = fixture();
    await expect(
      new SecurityRoundAssignmentLifecycleService(db as never).issue(
        ACTOR,
        issue,
        NOW,
      ),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_NOT_AVAILABLE'));
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.issue(ACTOR, issue, NOW)).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    source.isNamedApprover.mockResolvedValue(true);
    for (const principal of [ACTOR.userId, id(99)])
      await expect(
        service.issue(ACTOR, { ...issue, officerId: principal }, NOW),
      ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    await expect(
      service.issue({ ...ACTOR, schoolId: SCHOOL_B }, issue, NOW),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    await service.issue(ACTOR, issue, NOW);
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.issue(ACTOR, issue, NOW)).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    await expect(
      service.revoke({ ...ACTOR, schoolId: SCHOOL_B }, revoke, NOW),
    ).rejects.toBeDefined();
    await expect(
      service.reassign(
        ACTOR,
        { ...revoke, assignmentId: id(88) },
        { ...issue, id: id(10), officerId: REPLACEMENT },
        NOW,
      ),
    ).rejects.toBeDefined();
    expect(db.rows('security_round_assignment_revocations')).toHaveLength(0);
  });

  it.each([
    { id: 'bad' },
    { roundId: 'bad' },
    { officerId: 'bad' },
    { windowStart: 'bad' },
    { windowEnd: issue.windowStart },
    { requiredCheckpoints: [] },
    { requiredCheckpoints: ['A', 'A'] },
    { requiredCheckpoints: [' '] },
    {
      requiredCheckpoints: Array.from(
        { length: 31 },
        (_, i) => `Checkpoint ${i}`,
      ),
    },
    {
      completionRule: {
        requireLocationFix: true,
        requireCaptureInWindow: true,
      },
    },
    { reasonReference: 'https://not-opaque.test' },
    { evidenceReference: '' },
  ])(
    'validates explicit school configuration without defaults: %j',
    async (over) => {
      const { service, db } = fixture();
      await expect(
        service.issue(
          ACTOR,
          { ...issue, ...over } as RoundAssignmentIssue,
          NOW,
        ),
      ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_INVALID'));
      expect(db.writtenTables()).toEqual([]);
    },
  );

  it('validates revocation identity, references and paired intent ids', async () => {
    const { service } = fixture();
    for (const over of [
      { id: 'bad' },
      { assignmentId: 'bad' },
      { reasonReference: '' },
      { evidenceReference: '' },
    ])
      await expect(
        service.revoke(ACTOR, { ...revoke, ...over }, NOW),
      ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_INVALID'));
    await expect(
      service.reassign(ACTOR, revoke, { ...issue, id: revoke.id }, NOW),
    ).rejects.toMatchObject(code('SECURITY_LIFECYCLE_INVALID'));
  });
});
