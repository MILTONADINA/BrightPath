/**
 * Feature 77 FR-039: an assignment ended in the millisecond it started is ended
 * once and keeps a non-empty window (the store requires valid_to > valid_from).
 */
import type { PrismaService } from '../prisma/prisma.service';
import { SupervisorProjectsService } from './university-research-supervisor-projects.service';

jest.mock('./research-act-fence.helper', () => ({
  lockAndProveFactor: jest.fn(),
}));
jest.mock('./research-staff-records-scope.helper', () => ({
  linkedStaff: () => false,
  lockGrantedStaff: () => Promise.resolve({ organization_id: 'school' }),
}));
jest.mock('./research-supervision-lock.helper', () => ({
  lockSupervisionProject: () => Promise.resolve({ proposal_version: 1 }),
}));
jest.mock('./university-research-project-scope.helper', () => ({
  loadProjectForCaller: () =>
    Promise.resolve({ id: 'project', organizationId: 'school' }),
}));
jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

const NOW = new Date('2027-01-01T08:00:00.000Z');

describe('ending an assignment in its first millisecond', () => {
  beforeAll(() => {
    jest.useFakeTimers({ now: NOW });
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  it('ends it once, after its start, and repeats the stored row', async () => {
    const row = {
      id: 'assignment',
      supervisor_id: 'staff',
      proposal_version: 1,
      recorded_by: 'another',
      valid_from: NOW,
      valid_to: null as Date | null,
    };
    const update = jest.fn(({ data }: { data: { valid_to: Date } }) => {
      Object.assign(row, data);
      return Promise.resolve({ ...row });
    });
    const tx = {
      supervisor_assignments: {
        findFirst: () => Promise.resolve({ ...row }),
        update,
      },
    };
    const service = new SupervisorProjectsService(
      {
        $transaction: (run: (client: unknown) => unknown) => run(tx),
      } as unknown as PrismaService,
      { requireCapability: jest.fn() } as never,
      {} as never,
    );
    const end = () =>
      service.end(
        { tenantId: 'tenant', userId: 'person' } as never,
        'project',
        'assignment',
        'finished',
      );

    const ended = await end();
    expect(ended.valid_to?.getTime()).toBeGreaterThan(NOW.getTime());
    await expect(end()).resolves.toEqual(ended);
    expect(update).toHaveBeenCalledTimes(1);
  });
});
