import { findForbiddenFields } from './lms-analytics-recognition.helper';
import {
  IndicatorDefinitionFacts,
  buildIndicatorValue,
} from './participation-indicator.helper';
import { draftSupportCueFromIndicator } from './support-cue-generator.helper';
import {
  CueScope,
  SupportCueRow,
  SupportCueStore,
  SupportCuesService,
} from './support-cues.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ORG = '70000000-0000-4000-8000-000000000001';
const SCOPE: CueScope = { tenantId: TENANT, organizationId: ORG };
const STUDENT = 'a0000000-0000-4000-8000-000000000002';
const WINDOW = {
  start: new Date('2026-10-01T00:00:00Z'),
  end: new Date('2026-11-01T00:00:00Z'),
};

const DEFINITION: IndicatorDefinitionFacts = {
  id: 'd0000000-0000-4000-8000-000000000002',
  code: 'PARTICIPATION_COUNTS',
  version: 1,
  inputs: ['submissions_on_time', 'forum_posts'],
  windowDays: 31,
  formulaRef: 'raw_count_sum',
  permittedUse: 'staff_review_only',
  approvedBy: '40000000-0000-4000-8000-000000000009',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveTo: null,
};

/** Store that records inserted cues; the service is the only writer. */
class CueRecordingStore implements SupportCueStore {
  rows: SupportCueRow[] = [];
  async insertCue(scope: CueScope, row: SupportCueRow) {
    void scope;
    this.rows.push(row);
  }
  async findCue() {
    return null;
  }
  async isReviewerForLeaf() {
    return true;
  }
  async findReviewQueue() {
    return [];
  }
  async countOpen() {
    return 0;
  }
  async applyTransition() {
    return false;
  }
}

describe('US-63.2 human-reviewed support cues', () => {
  it('US-63.2: incomplete activity (forum source missing) yields a SUGGESTED cue listing the missing source', async () => {
    const value = buildIndicatorValue(DEFINITION, WINDOW, {
      submissions_on_time: { status: 'PRESENT', count: 4 },
      forum_posts: { status: 'MISSING' },
    });
    const draft = draftSupportCueFromIndicator(value);
    expect(draft).not.toBeNull();

    const store = new CueRecordingStore();
    const service = new SupportCuesService(store);
    const created = await service.createSuggestedCue(SCOPE, STUDENT, draft!);

    expect(created.state).toBe('SUGGESTED');
    expect(store.rows).toHaveLength(1);
    expect(store.rows[0]).toMatchObject({
      state: 'SUGGESTED',
      reasonCodes: ['MISSING_FORUM_POSTS_SOURCE'],
      sources: ['submissions_on_time'],
      missingSources: ['forum_posts'],
      reviewedBy: null,
      reviewedAt: null,
    });
    expect(store.rows[0].limits).toMatch(/not a finding about the learner/);
  });

  it('US-63.2: the cue carries no at-risk, decision, grade or notification state', async () => {
    const value = buildIndicatorValue(DEFINITION, WINDOW, {
      submissions_on_time: { status: 'PRESENT', count: 0 },
      forum_posts: { status: 'STALE' },
    });
    const store = new CueRecordingStore();
    await new SupportCuesService(store).createSuggestedCue(
      SCOPE,
      STUDENT,
      draftSupportCueFromIndicator(value)!,
    );
    expect(findForbiddenFields(store.rows[0])).toEqual([]);
    expect(Object.keys(store.rows[0]).sort()).toEqual(
      [
        'id',
        'studentId',
        'reasonCodes',
        'sources',
        'missingSources',
        'limits',
        'state',
        'reviewedBy',
        'reviewedAt',
      ].sort(),
    );
    expect(store.rows[0].state).toBe('SUGGESTED');
  });

  it('US-63.2: a learner with no activity in the window gets no cue (NO_DATA is never a cue)', () => {
    const value = buildIndicatorValue(DEFINITION, WINDOW, {
      submissions_on_time: { status: 'MISSING' },
      forum_posts: { status: 'MISSING' },
    });
    expect(value.status).toBe('NO_DATA');
    expect(draftSupportCueFromIndicator(value)).toBeNull();
  });

  it('US-63.2: a complete activity trace produces no cue', () => {
    const value = buildIndicatorValue(DEFINITION, WINDOW, {
      submissions_on_time: { status: 'PRESENT', count: 2 },
      forum_posts: { status: 'PRESENT', count: 5 },
    });
    expect(value.status).toBe('COMPLETE');
    expect(draftSupportCueFromIndicator(value)).toBeNull();
  });
});
