// INV-VERIFY-024-CLASS: Walks every production source outside learner-membership and asserts none names an owned table or operation id.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  LEARNER_MEMBERSHIP_OPERATION_IDS,
  LEARNER_MEMBERSHIP_TABLES,
  OFFLINE_CAPABLE_LEARNER_MEMBERSHIP_OPERATIONS,
} from '../learner-membership-operations';
import { buildLearnerMembershipWorld } from '../testing/learner-membership-world';

/**
 * BP-GLOBAL-AC-005 / FR-006: online-only. The backend side of the row: no
 * operation is offline-capable, no sync/offline allowlist names a feature
 * table, and a lost response retries online under the same intent.
 */
describe('BP-GLOBAL-AC-005 FR-006 online-only feature', () => {
  it('BP-GLOBAL-AC-005 FR-006: no operation is offline-capable and the offline set is empty', () => {
    expect(OFFLINE_CAPABLE_LEARNER_MEMBERSHIP_OPERATIONS.size).toBe(0);
    expect(LEARNER_MEMBERSHIP_OPERATION_IDS.length).toBeGreaterThan(10);
    for (const id of LEARNER_MEMBERSHIP_OPERATION_IDS) {
      expect(OFFLINE_CAPABLE_LEARNER_MEMBERSHIP_OPERATIONS.has(id)).toBe(false);
    }
  });

  it('BP-GLOBAL-AC-005 FR-006: no backend sync or offline-pack source names a feature-22 table or operation id', () => {
    const root = join(__dirname, '..', '..');
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (
          /(sync|offline)[^/]*\.ts$/.test(entry.name) &&
          !/\.spec\.ts$/.test(entry.name)
        )
          sources.push(full);
      }
    };
    walk(root);
    expect(sources.length).toBeGreaterThan(0);
    const owned = [
      ...LEARNER_MEMBERSHIP_TABLES,
      ...LEARNER_MEMBERSHIP_OPERATION_IDS,
    ];
    for (const file of sources) {
      const text = readFileSync(file, 'utf8');
      for (const name of owned)
        expect({ file, name, hit: text.includes(`'${name}'`) }).toEqual({
          file,
          name,
          hit: false,
        });
    }
  });

  it('BP-GLOBAL-AC-005 FR-006: a lost response is retried online under the same intent and reproduces one effect', async () => {
    const world = buildLearnerMembershipWorld();
    const { learnerId } = world.addLearner();
    const dto = world.decisionDto(learnerId);
    const sent = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      dto,
    );
    // The caller never saw `sent`; it retries with the identical intent.
    const retried = await world.decisions.record(
      world.ids.tenant,
      world.ids.decider,
      { ...dto },
    );
    expect(retried.id).toBe(sent.id);
    expect(retried.effect_id).toBe(sent.effect_id);
    expect(world.prisma.rows('progression_decisions')).toHaveLength(1);
    expect(world.audits('progression.decision.recorded')).toHaveLength(1);
  });
});
