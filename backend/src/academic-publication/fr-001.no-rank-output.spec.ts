import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  PUBLISHER,
  TEACHER,
  uuid,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeAppealService } from './grade-appeal.service';
import { GradePublicationService } from './grade-publication.service';
import { GradePublishedReadService } from './grade-published-read.service';
import {
  FORBIDDEN_GRADE_OUTPUT_KEYS,
  findForbiddenGradeKeys,
} from './grade-version-view.helper';
import { readFileSync } from 'fs';
import { join } from 'path';

/** FR-001 (BP-BLUEPRINT-0183-001): the grade lifecycle emits no rank/ability/risk/progression. */
describe('FR-001 no rank, ability, risk or progression output', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0183-001 FR-001: detects forbidden keys at any depth', () => {
    expect(
      findForbiddenGradeKeys({ items: [{ value: '1', Rank: 3 }] }),
    ).toEqual(['Rank']);
    expect(findForbiddenGradeKeys({ a: { promotion: true } })).toEqual([
      'promotion',
    ]);
  });

  it('BP-BLUEPRINT-0183-001 FR-001: publishes and lists grades without any forbidden field', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'PUBLISHED');
    const reads = new GradePublishedReadService(db.asPrisma());
    const page = await reads.listPublished(
      actorFor(PUBLISHER, OPS.GRADE_PUBLISHED_READ),
      {
        assessment_id: ASSESSMENT,
      },
    );
    expect(page.items).toHaveLength(2);
    expect(findForbiddenGradeKeys(page)).toEqual([]);
    const history = await reads.history(
      actorFor(PUBLISHER, OPS.GRADE_HISTORY_READ),
      Object.keys(ids)[0],
      {
        assessment_id: ASSESSMENT,
      },
    );
    expect(findForbiddenGradeKeys(history)).toEqual([]);
  });
  it('BP-BLUEPRINT-0183-001 FR-001: every lifecycle step response (draft, submit, approve, publish, appeal, withdraw) carries no forbidden field', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, {
      appeal_enabled: true,
      appeal_window_days: 14,
      appeal_evidence_minimum: 1,
    });
    allowAssignment();
    const outputs: unknown[] = [];
    const ids = await driveLifecycle(db, 'PUBLISHED');
    for (const row of db.rows('grade_versions')) outputs.push(row);
    for (const table of [
      'grade_reviews',
      'grade_publications',
      'grade_current_projections',
    ]) {
      for (const row of db.rows(table)) outputs.push(row);
    }
    const appeals = new GradeAppealService(db.asPrisma());
    const filed = await appeals.file(
      actorFor(TEACHER, OPS.GRADE_APPEAL_FILE),
      ids[LEARNER_A],
      { intent_id: uuid(), grounds: 'g', evidence_refs: ['e'] },
    );
    outputs.push(filed);
    outputs.push(
      await appeals.resolve(
        actorFor(uuid(), OPS.GRADE_APPEAL_RESOLVE),
        filed.id,
        {
          intent_id: uuid(),
          outcome: 'CONFIRM',
          reason: 'r',
          next_review_notice: 'n',
          conflict_declared: false,
        } as never,
      ),
    );
    outputs.push(
      await new GradePublicationService(db.asPrisma()).withdraw(
        actorFor(PUBLISHER, OPS.GRADE_WITHDRAW),
        ids[LEARNER_A],
        { intent_id: uuid(), reason: 'r', notice: 'n' },
      ),
    );
    expect(outputs.length).toBeGreaterThan(10);
    expect(findForbiddenGradeKeys(outputs)).toEqual([]);
  });

  it('BP-BLUEPRINT-0183-001 FR-001: no academic-publication API response schema declares a rank, ability, risk or progression property', () => {
    const doc = JSON.parse(
      readFileSync(join(__dirname, '../../openapi.json'), 'utf8'),
    ) as {
      paths: Record<string, unknown>;
      components: { schemas: Record<string, unknown> };
    };
    const paths = Object.keys(doc.paths).filter((p) =>
      p.includes('/academic-publication/'),
    );
    expect(paths.length).toBeGreaterThan(10);
    const seen = new Set<string>();
    const props = new Set<string>();
    const walk = (node: unknown): void => {
      if (node === null || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node)) {
        if (key === '$ref' && typeof value === 'string') {
          const name = value.split('/').pop() as string;
          if (!seen.has(name)) {
            seen.add(name);
            walk(doc.components.schemas[name]);
          }
        } else if (key === 'properties' && value && typeof value === 'object') {
          Object.keys(value).forEach((p) => props.add(p));
          walk(value);
        } else {
          walk(value);
        }
      }
    };
    paths.forEach((p) => walk(doc.paths[p]));
    expect(seen.size).toBeGreaterThan(5);
    expect(props.size).toBeGreaterThan(20);
    expect(
      [...props].filter((p) =>
        FORBIDDEN_GRADE_OUTPUT_KEYS.includes(p.toLowerCase()),
      ),
    ).toEqual([]);
  });
});
