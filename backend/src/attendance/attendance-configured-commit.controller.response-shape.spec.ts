import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  ACTOR,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
} from './attendance-commit-fixture.spec-helper';
import { AttendanceConfiguredCommitController } from './attendance-configured-commit.controller';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

/** The whole attendance_commits row, as the real client returns it before `select`. */
const storedCommit = () => ({
  ...commitRow(),
  tenant_id: TENANT,
  committed_by: ACTOR,
});

/** INV-CONTRACT-023: a configured-session commit publishes what `toCommitView` returns. */
describe('INV-CONTRACT-023 attendance commit response matches its published DTO', () => {
  it('commit: the first write and the intent replay', async () => {
    const h = commitHarness();
    h.reset();
    jest.mocked(resolveGrantedAttendanceCohort).mockResolvedValue(ORG);
    h.tx.attendance_commits.create.mockResolvedValue(storedCommit());
    const service = new AttendanceConfiguredCommitService(
      selectHonouringPrisma(h.prisma) as never,
    );
    const committed = await service.commit(
      ACTOR,
      TENANT,
      [],
      SESSION,
      commitDto(),
    );
    h.prisma.attendance_commits.findFirst.mockResolvedValue(storedCommit());
    const replayed = await service.commit(
      ACTOR,
      TENANT,
      [],
      SESSION,
      commitDto(),
    );
    expect(replayed).toEqual(committed);
    const mismatches = [committed, replayed].flatMap((body) =>
      routeResponseMismatches(
        AttendanceConfiguredCommitController,
        'commit',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
