import { TENANT } from '../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from '../departments/school-records/approver-binding.spec-helper';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesModule } from './activities.module';

const TEAM = '50000000-0000-4000-8000-000000000001';
const RECORD = '50000000-0000-4000-8000-000000000002';
const LEARNER = '50000000-0000-4000-8000-000000000003';

const db = {
  sports_teams: {
    findMany: jest.fn(() =>
      Promise.resolve([{ id: TEAM, sports_team_members: [] }]),
    ),
  },
  learner_record_versions: {
    findMany: jest.fn(() =>
      Promise.resolve([
        {
          id: 'version',
          organization_id: 'school',
          student_id: LEARNER,
          record_id: RECORD,
          record_version: 1,
          action: 'SET',
          membership: { team_id: TEAM },
        },
      ]),
    ),
  },
  students: {
    findMany: jest.fn(() =>
      Promise.resolve([{ id: LEARNER, organization_id: 'school' }]),
    ),
  },
  sports_team_members: { findMany: jest.fn(() => Promise.resolve([])) },
};

describe('ActivitiesModule learner record readers (feature 03 FR-016)', () => {
  it('adds the governed membership to the team roster', async () => {
    const { moduleRef } = await compileForRequest(ActivitiesModule, db);
    // J095: the sports controller now sits behind a request-scoped grant
    // dependency, so it is resolved per request instead of read from the
    // module registry.
    const controller = await moduleRef.resolve(ActivitiesSportsController, {
      strict: false,
    });
    const teams: unknown = await Reflect.apply(
      controller.getSportsTeams,
      controller,
      [
        {
          user: { tenant_id: TENANT },
          organizationScope: { tenantWide: true, organizationIds: [] },
        },
      ],
    );
    expect(teams).toMatchObject([
      {
        id: TEAM,
        sports_team_members: [{ id: RECORD, status: 'active' }],
      },
    ]);
  });
});
