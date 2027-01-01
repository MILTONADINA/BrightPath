import { Logger } from '@nestjs/common';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { SecurityRoundAssignmentLifecycleService } from './security-round-assignment-lifecycle.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import {
  LifecycleDb,
  ACTOR,
  NOW,
  NEXT_ID,
} from './security-governed-lifecycle.spec-helper';
import {
  seedProfile,
  SCHOOL_B,
  OTHER_TENANT,
} from './security-ops-fake-db.spec-helper';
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
  for (const roundId of [issue.roundId, id(11)])
    db.seed('security_rounds', {
      id: roundId,
      tenant_id: ACTOR.tenantId,
      organization_id: ACTOR.schoolId,
    });
  const source = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  return {
    db,
    source,
    service: new SecurityRoundAssignmentLifecycleService(asPrisma(db), source),
    rounds: new SecurityRoundObservationsService(asPrisma(db)),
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
      'security.round_assignments',
      ACTOR.userId,
      expect.objectContaining({ $executeRaw: expect.any(Function) }),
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
      new SecurityRoundAssignmentLifecycleService(asPrisma(db)).issue(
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

const OUTSIDER = id(50);
const FOREIGN_OFFICER = id(51);
const OTHER_APPROVER = id(60);
const OTHER_OFFICER = id(61);

/** A named approver and officer in a sibling school and in another tenant.
 * The other tenant reuses the school id so only the tenant predicate differs.
 */
function foreignScopes(db: LifecycleDb) {
  seedProfile(db, OUTSIDER, SCHOOL_B);
  seedProfile(db, FOREIGN_OFFICER, SCHOOL_B);
  seedProfile(db, OTHER_APPROVER, ACTOR.schoolId, OTHER_TENANT);
  seedProfile(db, OTHER_OFFICER, ACTOR.schoolId, OTHER_TENANT);
  return [
    {
      approver: { ...ACTOR, userId: OUTSIDER, schoolId: SCHOOL_B },
      officerId: FOREIGN_OFFICER,
    },
    {
      approver: { ...ACTOR, userId: OTHER_APPROVER, tenantId: OTHER_TENANT },
      officerId: OTHER_OFFICER,
    },
  ];
}

const lockKey = (roundId: string) =>
  `security-round-authority:${JSON.stringify([ACTOR.tenantId, ACTOR.schoolId, roundId])}`;

describe('J130 refusals, isolation, locking and denial log', () => {
  it('refuses an unnamed approver on revoke and reassign with no write', async () => {
    const { service, source, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.revoke(ACTOR, revoke, NOW)).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    await expect(
      service.reassign(
        ACTOR,
        revoke,
        { ...issue, id: id(10), officerId: REPLACEMENT },
        NOW,
      ),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    expect(db.rows('security_round_assignment_revocations')).toEqual([]);
    expect(db.rows('security_round_assignments')).toHaveLength(1);
  });

  it('refuses an officer revoking or reassigning their own assignment', async () => {
    const { service, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    const officer = { ...ACTOR, userId: OFFICER };
    await expect(service.revoke(officer, revoke, NOW)).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    await expect(
      service.reassign(
        officer,
        revoke,
        { ...issue, id: id(10), officerId: REPLACEMENT },
        NOW,
      ),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    expect(db.rows('security_round_assignment_revocations')).toEqual([]);
  });

  it('refuses a named approver who is not a current member of the school', async () => {
    const { service, db } = fixture();
    await expect(
      service.issue({ ...ACTOR, userId: id(77) }, issue, NOW),
    ).rejects.toMatchObject(code('SECURITY_ROUND_APPROVER_REQUIRED'));
    expect(db.writtenTables()).toEqual([]);
  });

  it('answers another school or tenant revoking or reassigning with not found and writes nothing', async () => {
    const { service, db } = fixture();
    const scopes = foreignScopes(db);
    await service.issue(ACTOR, issue, NOW);
    const audits = db.rows('audit_logs').length;
    for (const { approver, officerId } of scopes) {
      await expect(service.revoke(approver, revoke, NOW)).rejects.toMatchObject(
        { code: 'SECURITY.RECORD.NOT_FOUND' },
      );
      await expect(
        service.reassign(
          approver,
          revoke,
          { ...issue, id: id(10), officerId },
          NOW,
        ),
      ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    }
    expect(db.rows('security_round_assignment_revocations')).toEqual([]);
    expect(db.rows('security_round_assignments')).toHaveLength(1);
    expect(db.rows('audit_logs')).toHaveLength(audits);
  });

  it('shows another school or tenant no assignment, round or observation of the same officer', async () => {
    const { service, rounds, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    await rounds.record(
      { ...ACTOR, userId: OFFICER },
      issue.roundId,
      observation,
      NOW,
    );
    for (const scope of [{ schoolId: SCHOOL_B }, { tenantId: OTHER_TENANT }]) {
      const foreign = { ...ACTOR, userId: OFFICER, ...scope };
      expect((await rounds.listOwnAssignments(foreign, {})).data).toEqual([]);
      await expect(rounds.get(foreign, issue.roundId)).rejects.toMatchObject({
        code: 'SECURITY.RECORD.NOT_FOUND',
      });
      await expect(
        rounds.record(
          foreign,
          issue.roundId,
          { ...observation, id: id(70) },
          NOW,
        ),
      ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    }
    expect(db.rows('security_round_observations')).toHaveLength(1);
  });

  it('predicates tenant and school on every read of issue, revoke and reassign', async () => {
    const { service, rounds, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    await service.issue(ACTOR, issue, NOW);
    await service.revoke(ACTOR, revoke, NOW);
    await service.revoke(ACTOR, revoke, NOW);
    const next = { ...issue, id: id(10), roundId: id(11) };
    await service.issue(ACTOR, next, NOW);
    await service.reassign(
      ACTOR,
      { ...revoke, id: id(12), assignmentId: next.id },
      { ...next, id: id(13), officerId: REPLACEMENT },
      NOW,
    );
    await rounds.get({ ...ACTOR, userId: REPLACEMENT }, next.roundId);
    const reads = db.calls.filter((call) => call.op === 'findFirst');
    expect(new Set(reads.map((call) => call.table))).toEqual(
      new Set([
        'profiles',
        'security_round_assignments',
        'security_rounds',
        'security_round_assignment_revocations',
        'audit_logs',
      ]),
    );
    for (const call of reads)
      expect(call.args.where).toMatchObject({
        tenant_id: ACTOR.tenantId,
        [call.table === 'audit_logs' ? 'school_id' : 'organization_id']:
          ACTOR.schoolId,
      });
  });

  it('takes the same round lock for issue, observation write, revoke and reassign', async () => {
    const { service, rounds, db } = fixture();
    const taken = () => {
      const keys = db.$executeRaw.mock.calls.map(
        (call) => (call[0] as { values: unknown[] }).values[0],
      );
      db.$executeRaw.mockClear();
      return keys;
    };
    await service.issue(ACTOR, issue, NOW);
    expect(taken()).toEqual([lockKey(issue.roundId)]);
    await rounds.record(
      { ...ACTOR, userId: OFFICER },
      issue.roundId,
      observation,
      NOW,
    );
    expect(taken()).toEqual([lockKey(issue.roundId)]);
    await service.revoke(ACTOR, revoke, NOW);
    expect(taken()).toEqual([lockKey(issue.roundId)]);
    await service
      .reassign(
        ACTOR,
        revoke,
        { ...issue, id: id(10), officerId: REPLACEMENT },
        NOW,
      )
      .catch(() => undefined);
    expect(taken()).toEqual([lockKey(issue.roundId)]);
  });

  it('refuses a repeated observation that loses the insert race to a revocation', async () => {
    const { service, rounds, db } = fixture();
    await service.issue(ACTOR, issue, NOW);
    jest.spyOn(db, '$transaction').mockImplementationOnce(() => {
      db.seed('security_round_observations', {
        id: observation.id,
        tenant_id: ACTOR.tenantId,
        organization_id: ACTOR.schoolId,
        round_id: issue.roundId,
        officer_id: OFFICER,
      });
      db.seed('security_round_assignment_revocations', {
        tenant_id: ACTOR.tenantId,
        organization_id: ACTOR.schoolId,
        assignment_id: issue.id,
      });
      return Promise.reject(
        Object.assign(new Error('Unique constraint failed'), {
          code: 'P2002',
        }),
      );
    });
    await expect(
      rounds.record(
        { ...ACTOR, userId: OFFICER },
        issue.roundId,
        observation,
        NOW,
      ),
    ).rejects.toMatchObject({ code: 'SYNC.PRELOAD.SCOPE_REVOKED' });
  });

  it('logs a denied appointment without any identifier or command content', async () => {
    const { service, source } = fixture();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    source.isNamedApprover.mockResolvedValue(false);
    await expect(service.issue(ACTOR, issue, NOW)).rejects.toMatchObject(
      code('SECURITY_ROUND_APPROVER_REQUIRED'),
    );
    expect(warn.mock.calls).toEqual([['Round appointment denied']]);
    warn.mockRestore();
  });
});
