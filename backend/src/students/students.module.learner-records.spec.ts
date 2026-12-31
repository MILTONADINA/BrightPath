import { TENANT } from '../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../departments/school-records/approver-binding.spec-helper';
import { LearnerRecordReader } from './learner-records/learner-record-reader';
import { StudentsRecordsController } from './students-records.controller';
import { StudentsModule } from './students.module';

const LEARNER = '50000000-0000-4000-8000-000000000001';
const RECORD = '50000000-0000-4000-8000-000000000002';
const VERSION = '50000000-0000-4000-8000-000000000003';
const DAY = new Date('2026-12-01T00:00:00.000Z');

const none = {
  count: jest.fn(() => Promise.resolve(0)),
  findFirst: jest.fn(() => Promise.resolve(null)),
  findMany: jest.fn(() => Promise.resolve([])),
};
const db = {
  students: {
    findFirst: jest.fn(() =>
      Promise.resolve({
        organization_id: 'school',
        first_name: 'A',
        last_name: 'B',
        admission_number: '1',
      }),
    ),
  },
  learner_record_versions: {
    findMany: jest.fn(() =>
      Promise.resolve([
        {
          id: VERSION,
          tenant_id: TENANT,
          student_id: LEARNER,
          record_id: RECORD,
          record_version: 1,
          action: 'SET',
          drafted_at: DAY,
          publication: { published_at: DAY },
          achievement: { title: 'governed', achievement_date: DAY },
        },
      ]),
    ),
  },
  student_achievements: none,
};

describe('StudentsModule learner record readers (feature 03 FR-014)', () => {
  it('serves achievements from the governed record', async () => {
    const { moduleRef } = await compileForRequest(
      StudentsModule,
      db,
      (token) => (token === LearnerRecordReader ? undefined : {}),
    );
    const controller = moduleRef.get(StudentsRecordsController, {
      strict: false,
    });
    const page: unknown = await Reflect.apply(
      controller.getAchievements,
      controller,
      [LEARNER, { user: { tenant_id: TENANT } }, {}],
    );
    expect(page).toMatchObject({
      data: [{ id: RECORD, title: 'governed', source_version_id: VERSION }],
    });
  });
});
