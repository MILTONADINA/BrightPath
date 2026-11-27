import { listSessionRoster } from './attendance-configured-session-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { resolveReportCardFields } from '../record-boundaries/report-cards/report-card-issue-policy.helper';
import { renderReportCard } from '../record-boundaries/report-cards/report-card-issue-render.helper';
import { loadReportCardSources } from '../record-boundaries/report-cards/report-card-issue-source.helper';
import {
  GRADE_1,
  gradeRow,
  SCOPE,
  sourceDb,
  STUDENT,
  TARGET,
} from '../record-boundaries/report-cards/report-card-issue.spec-fixtures';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const COHORT = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const SESSION = '77777777-7777-4777-8777-777777777777';
const LEARNER = '88888888-8888-4888-8888-888888888888';
const GRANTS = {
  grants: [
    {
      organizationId: ORG,
      role: 'teacher' as const,
      capability: 'BP-ATTENDANCE-PROJECTION-001' as const,
    },
  ],
};
const LEAK = [
  'clinical_notes',
  'conduct_incidents',
  'fee_balance',
  'accommodation',
  'date_of_birth',
  'national_id',
];

describe('BP-BLUEPRINT-0049-001 FR-018 purpose-partitioned learner data and issued history untouched by demographic correction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it('BP-BLUEPRINT-0049-001 FR-018: an attendance-authorized learner projection selects only id and status and echoes no clinical, conduct, finance or accommodation payload', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        learner_id: LEARNER,
        status: 'ABSENT',
        ...Object.fromEntries(LEAK.map((k) => [k, 'secret-value'])),
      },
    ]);
    const prisma = {
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({
          id: SESSION,
          organization_id: ORG,
          cohort_id: COHORT,
          tenant_id: TENANT,
        }),
      },
      attendance_session_marks: { findMany },
      attendance_corrections: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;
    const page = await listSessionRoster(
      prisma,
      ACTOR,
      TENANT,
      GRANTS,
      SESSION,
      {},
    );
    expect(Object.keys(findMany.mock.calls[0][0].select).sort()).toEqual([
      'learner_id',
      'status',
    ]);
    expect(page.data).toEqual([{ learner_id: LEARNER, status: 'ABSENT' }]);
    expect(JSON.stringify(page)).not.toContain('secret-value');
  });

  it('BP-BLUEPRINT-0049-001 FR-018: an issued report card names the learner by id only, so a demographic correction cannot rewrite it', async () => {
    const render = async () =>
      renderReportCard({
        target: TARGET,
        sources: await loadReportCardSources(
          sourceDb([gradeRow(GRADE_1)]) as never,
          SCOPE,
          TARGET,
        ),
        fields: resolveReportCardFields(),
        locale: 'en',
        supersedesId: null,
      });
    const before = await render();
    const after = await render();
    expect(before.document.student_id).toBe(STUDENT);
    for (const key of ['first_name', 'last_name', 'date_of_birth', 'gender']) {
      expect(JSON.stringify(before.document)).not.toContain(key);
    }
    expect(after.contentDigest).toBe(before.contentDigest);
  });
});
