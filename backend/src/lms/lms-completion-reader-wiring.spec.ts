import { computeLmsUnlockState } from './lms-prerequisite-graph.helper';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';
import {
  MemoryDb,
  TENANT,
  SCHOOL,
  OTHER_SCHOOL,
  actorOf,
} from './lms-discussion.spec-helper';

const learner = 'learner-1';
const course = 'course-1';
const prerequisite = 'unit-1';
const dependent = 'unit-2';
const edge = { module_id: dependent, requires_module_id: prerequisite };

function fixture() {
  const db = new MemoryDb();
  db.tables.course_units.push(
    ...[prerequisite, dependent].map((id) => ({
      id,
      tenant_id: TENANT,
      course_id: course,
      deleted_at: null,
    })),
  );
  db.tables.lms_prerequisite_graph_versions.push({
    id: 'graph-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_id: course,
    version: 1,
    edges: [edge],
  });
  db.tables.lms_unlock_overrides.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_id: course,
    kind: 'completion',
    module_id: prerequisite,
    learner_id: learner,
    corrected_version: 1,
    created_at: new Date(),
    id: 'override-1',
  });
  const scope = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_id: course,
    learner_id: learner,
    module_id: prerequisite,
  };
  db.tables.lms_completion_evidence.push({
    ...scope,
    id: 'complete-1',
    evidence_version: 1,
    revoked_at: null,
  });
  const service = new LmsUnlockingStateService(db.prisma());
  const read = () =>
    service.state(actorOf(learner), course, { organization_id: SCHOOL });
  return { db, scope, service, read };
}

describe('LMS current completion lifecycle readers', () => {
  it('completion reader mutation sentinel: an old accepted override never resurrects revoked authoritative proof', async () => {
    const f = fixture();
    expect(
      (await f.read()).modules.find((m) => m.module_id === dependent)?.unlocked,
    ).toBe(true);
    f.db.tables.lms_completion_evidence.push({
      ...f.scope,
      id: 'revocation-2',
      evidence_version: 2,
      revoked_at: new Date(),
    });
    expect(
      (await f.read()).modules.find((m) => m.module_id === dependent),
    ).toEqual({
      module_id: dependent,
      unlocked: false,
      blocked_by: [prerequisite],
    });
    expect(f.db.tables.lms_completion_evidence).toHaveLength(2);
    expect(f.db.tables.lms_unlock_overrides[0].corrected_version).toBe(1);
    f.db.tables.lms_completion_evidence.push({
      ...f.scope,
      id: 'correction-3',
      evidence_version: 3,
      revoked_at: null,
    });
    expect(
      (await f.read()).modules.find((m) => m.module_id === dependent)?.unlocked,
    ).toBe(true);
  });

  it.each([
    { tenant_id: 'foreign-tenant' },
    { organization_id: OTHER_SCHOOL },
    { learner_id: 'other-learner' },
    { course_id: 'other-course' },
  ])(
    'does not apply foreign or unrelated revocation %o',
    async (foreignScope) => {
      const f = fixture();
      f.db.tables.lms_completion_evidence.push({
        ...f.scope,
        ...foreignScope,
        id: 'foreign-revocation',
        evidence_version: 9,
        revoked_at: new Date(),
      });
      expect(
        (await f.read()).modules.find((m) => m.module_id === dependent)
          ?.unlocked,
      ).toBe(true);
    },
  );

  it('FR-014: an override recorded after the revocation is the correction path and unlocks', async () => {
    const f = fixture();
    f.db.tables.lms_completion_evidence.push({
      ...f.scope,
      id: 'revocation-2',
      evidence_version: 2,
      revoked_at: new Date('2026-01-01T00:00:00Z'),
      created_at: new Date('2026-01-01T00:00:00Z'),
    });
    const unlocked = async () =>
      (await f.read()).modules.find((m) => m.module_id === dependent)?.unlocked;
    // Revoked at an earlier time but recorded after the override: still locked.
    f.db.tables.lms_unlock_overrides[0].created_at = new Date(
      '2026-02-01T00:00:00Z',
    );
    f.db.tables.lms_completion_evidence[1].created_at = new Date(
      '2026-03-01T00:00:00Z',
    );
    await expect(unlocked()).resolves.toBe(false);
    f.db.tables.lms_unlock_overrides[0].created_at = new Date(
      '2026-04-01T00:00:00Z',
    );
    await expect(unlocked()).resolves.toBe(true);
  });

  it('fails closed when a capped history could have omitted a superseding revocation', async () => {
    const f = fixture();
    for (let version = 2; version <= 5000; version++) {
      f.db.tables.lms_completion_evidence.push({
        ...f.scope,
        id: `complete-${version}`,
        evidence_version: version,
        revoked_at: null,
      });
    }
    await expect(f.read()).rejects.toMatchObject({
      response: { code: 'LMS_COMPLETION_READ_INCOMPLETE' },
    });
  });

  it('refuses duplicate contradictory facts and preserves absence as incomplete', () => {
    const complete = {
      module_id: prerequisite,
      evidence_version: 2,
      revoked: false,
    };
    const revoked = { ...complete, revoked: true };
    const selected = new Map([[prerequisite, 1]]);
    for (const facts of [[complete, revoked], [revoked, complete], []]) {
      expect(
        computeLmsUnlockState([dependent], [edge], facts, selected),
      ).toEqual([
        { module_id: dependent, unlocked: false, blocked_by: [prerequisite] },
      ]);
    }
  });
});
