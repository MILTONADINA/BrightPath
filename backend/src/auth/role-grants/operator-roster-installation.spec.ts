import { OperatorRosterInstallation } from './operator-roster-installation.service';
import { operatorRefusal } from './authority-source.operator.helper';
import type { OperatorRoster } from './authority-source.ports';
import {
  memoryRosterMark,
  rosterFixture,
} from './authority-source.spec-helper';

const HOUR = 3_600_000;
const roster = (sequence: number): OperatorRoster =>
  rosterFixture({
    sequence,
    issuedAt: new Date(Date.now() - HOUR),
    expiresAt: new Date(Date.now() + HOUR),
  }).current();

const start = (
  current: OperatorRoster | null,
  marks: ReturnType<typeof memoryRosterMark>,
) =>
  new OperatorRosterInstallation(
    {} as never,
    { current: () => Promise.resolve(current) },
    marks,
  ).onApplicationBootstrap();

describe('AS-R12-AC1 installation records the roster order (FR-099)', () => {
  it('records a verified roster at start and never goes back', async () => {
    const marks = memoryRosterMark();
    await start(null, marks);
    await expect(marks.read({} as never)).resolves.toBeNull();
    await start(roster(2), marks);
    await start(roster(1), marks);
    await expect(marks.read({} as never)).resolves.toMatchObject({
      sequence: 2,
    });
  });

  it('records nothing for a roster that does not verify or jumps too far', async () => {
    const marks = memoryRosterMark();
    const altered = roster(1);
    await start({ ...altered, record: `${altered.record}x` }, marks);
    await start(roster(1001), marks);
    await expect(marks.read({} as never)).resolves.toBeNull();
  });

  it('a read of the recorded roster is judged without a write', async () => {
    const marks = memoryRosterMark();
    await start(roster(1), marks);
    const raise = jest.spyOn(marks, 'raise');
    // Named nowhere: refused by name, not by an unknown order.
    await expect(
      operatorRefusal(
        { roster: { current: () => Promise.resolve(roster(1)) }, marks },
        {
          personId: 'someone',
          capability: 'profile.claims.read',
          now: new Date(),
          tx: {} as never,
          records: false,
        },
      ),
    ).resolves.toBe('NOT_ON_ROSTER');
    expect(raise).not.toHaveBeenCalled();
  });

  it('a failing store never stops the start', async () => {
    const marks = memoryRosterMark();
    jest.spyOn(marks, 'read').mockRejectedValue(new Error('down'));
    await expect(start(roster(1), marks)).resolves.toBeUndefined();
  });
});
