import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ROSTER_CREATION_CASES,
  ROSTER_CLASS_NOT_SAVED_NOTICE,
  ROSTER_LEARNER_ONLY_NOTICE,
  rosterJourneyInput,
} from './roster-journey-input.ts';

/** Feature 96 FR-006; profile list A row 51 is learner creation, not row 21 placement. */
describe('R5 roster journey input (BP-LEARNER-ONBOARD-BATCH-001)', () => {
  it('keeps the empty class column and explicit enrolled status for minimum creation', () => {
    const input = rosterJourneyInput('RUN1');
    assert.deepEqual(input.learner, {
      learner_number: 'E2E-RUN1',
      first_name: 'E2E',
      last_name: 'RosterRUN1',
      status: 'enrolled',
    });
    assert.equal(input.paste, 'E2E-RUN1\tE2E\tRosterRUN1\t\tenrolled');
    assert.deepEqual(input.paste.split('\t'), ['E2E-RUN1', 'E2E', 'RosterRUN1', '', 'enrolled']);
  });

  it('keeps a class hint in its own column without adding it to the creation fields', () => {
    const input = rosterJourneyInput('RUN2', 'E2E class hint');
    assert.equal(input.paste, 'E2E-RUN2\tE2E\tRosterRUN2\tE2E class hint\tenrolled');
    assert.deepEqual(input.learner, {
      learner_number: 'E2E-RUN2',
      first_name: 'E2E',
      last_name: 'RosterRUN2',
      status: 'enrolled',
    });
  });

  it('declares both the minimum and advisory cases without requiring a seeded class', () => {
    assert.equal(ROSTER_CREATION_CASES.length, 2);
    assert.equal(ROSTER_CREATION_CASES[0].classText, '');
    assert.notEqual(ROSTER_CREATION_CASES[1].classText, '');
    assert.notEqual(ROSTER_CREATION_CASES[0].key, ROSTER_CREATION_CASES[1].key);
    for (const scenario of ROSTER_CREATION_CASES) {
      const input = rosterJourneyInput(`RUN${scenario.key}`, scenario.classText);
      assert.equal(input.paste.split('\t').length, 5);
      assert.equal(input.paste.split('\t')[3], scenario.classText);
    }
  });

  it('rejects run markers that could corrupt a learner number or inject roster rows', () => {
    for (const run of ['', 'run', 'RUN 1', 'RUN\t1', 'RUN\n1', 'RUN,1', 'RUN\r1']) {
      assert.throws(() => rosterJourneyInput(run), /uppercase letters and digits/);
    }
  });

  it('rejects class hints that would inject extra columns or learners', () => {
    for (const hint of ['7A\tenrolled', '7A\nE2E-other', '7A\rE2E-other']) {
      assert.throws(() => rosterJourneyInput('RUN3', hint), /one paste cell/);
    }
  });

  it('pins the learner-only notice and the supplied-class advisory separately', () => {
    assert.equal(
      ROSTER_LEARNER_ONLY_NOTICE,
      'This step creates learner records only. Learners are placed in a class separately, through enrolment.'
    );
    assert.equal(
      ROSTER_CLASS_NOT_SAVED_NOTICE,
      'Row 1: the class is not saved in this step. It creates the learner record only; place the learner in a class through enrolment.'
    );
  });

  it('NOT_PROVEN (recorded staging acceptance for BP-LEARNER-ONBOARD-BATCH-001 and separate authorized placement/read-back for BP-ENROLMENT-CREATE-001 have not run): minimum input is not placement evidence', () => {
    const { learner } = rosterJourneyInput('RUN4', 'E2E class hint');
    assert.deepEqual(Object.keys(learner).sort(), [
      'first_name',
      'last_name',
      'learner_number',
      'status',
    ]);
    assert.equal('cohort_version_id' in learner, false);
    assert.equal('prerequisite_record_id' in learner, false);
    assert.equal('class_section_id' in learner, false);
    assert.equal('grade_level_id' in learner, false);
  });
});
