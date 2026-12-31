/** Feature 30 FR-053, AS-R2-AC5: an older roster is refused once a newer one verifies. */
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NoOperatorRosterMark,
  type OperatorRoster,
  type OperatorRosterMarkStore,
} from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import {
  INSTALLED_TARGET,
  NOW,
  memoryRosterMark,
  rosterFixture,
} from './authority-source.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

// A write capability: only a write path records the order (FR-056).
const WRITE = 'profile.budget.record';
const READ = 'release.manifest.read';

const roster = (sequence: unknown, entry?: Record<string, unknown>) =>
  rosterFixture({
    sequence,
    entry,
    capabilities: [WRITE, READ],
  }).current();

/** Two instances of the backend that share one mark. */
function instance(
  current: () => OperatorRoster,
  marks: OperatorRosterMarkStore,
  capability: string = WRITE,
) {
  const stored = operatorGrantTables(() => ['op-1']); // FR-094
  const resolver = new AuthoritySourceResolver(
    {
      ...stored,
      profiles: {
        ...stored.profiles,
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      },
    } as never,
    undefined,
    undefined,
    undefined,
    { current: () => Promise.resolve(current()) },
    marks,
  );
  return () => resolver.decide({ capability, personId: 'op-1' });
}

const refused = (reason: string) => ({ granted: false, reason });

describe('AS-R2-AC5 roster sequence', () => {
  it('refuses the older unexpired roster after a newer one verified', async () => {
    const marks = memoryRosterMark();
    const older = roster(1);
    const newer = roster(2);
    const first = instance(() => older, marks);
    const second = instance(() => newer, marks);
    await expect(first()).resolves.toEqual({ granted: true });
    await expect(second()).resolves.toEqual({ granted: true });
    await expect(first()).resolves.toEqual(refused('ROSTER_SUPERSEDED'));
    await expect(second()).resolves.toEqual({ granted: true });
  });

  // FR-067 (verifier F8): a signed-in stranger moves no mark.
  it('AS-R4-AC7 a caller the roster does not name leaves the mark alone', async () => {
    const marks = memoryRosterMark();
    const raise = jest.spyOn(marks, 'raise');
    const older = roster(1);
    const newer = roster(2, { person_id: 'op-2' });
    await expect(instance(() => newer, marks)()).resolves.toEqual(
      refused('NOT_ON_ROSTER'),
    );
    expect(raise).not.toHaveBeenCalled();
    await expect(instance(() => older, marks)()).resolves.toEqual({
      granted: true,
    });
  });

  it('AS-R4-AC7 a named but revoked caller still records the newer roster', async () => {
    const marks = memoryRosterMark();
    const older = roster(1);
    const newer = roster(2, { revoked: true });
    await expect(instance(() => newer, marks)()).resolves.toEqual(
      refused('ROSTER_ENTRY_REVOKED'),
    );
    await expect(instance(() => older, marks)()).resolves.toEqual(
      refused('ROSTER_SUPERSEDED'),
    );
  });

  // FR-067 (verifier F6): no single roster can exhaust the order.
  it.each([
    ['with no mark yet', 0],
    ['above the recorded mark', 7],
  ])('AS-R4-AC7 records at most 1000 above, %s', async (_name, recorded) => {
    const marks = memoryRosterMark();
    if (recorded) await instance(() => roster(recorded), marks)();
    const beyond = roster(recorded + 1001);
    await expect(instance(() => beyond, marks)()).resolves.toEqual(
      refused('ROSTER_SEQUENCE_OUT_OF_RANGE'),
    );
    await expect(marks.read(new PrismaService())).resolves.toEqual(
      recorded ? expect.objectContaining({ sequence: recorded }) : null,
    );
    const edge = roster(recorded + 1000);
    await expect(instance(() => edge, marks)()).resolves.toEqual({
      granted: true,
    });
  });

  it('AS-R4-AC7 the top sequence number locks nobody out', async () => {
    const marks = memoryRosterMark();
    const top = roster(Number.MAX_SAFE_INTEGER);
    await instance(() => roster(1), marks)();
    await expect(instance(() => top, marks)()).resolves.toEqual(
      refused('ROSTER_SEQUENCE_OUT_OF_RANGE'),
    );
    await expect(instance(() => roster(2), marks)()).resolves.toEqual({
      granted: true,
    });
  });

  it('refuses another roster at the same sequence', async () => {
    const marks = memoryRosterMark();
    const one = roster(3);
    const other = roster(3, { person_id: 'op-1', revoked: true });
    await expect(instance(() => one, marks)()).resolves.toEqual({
      granted: true,
    });
    await expect(instance(() => other, marks)()).resolves.toEqual(
      refused('ROSTER_SUPERSEDED'),
    );
  });

  it.each([undefined, 0, -1, 1.5, '2', 2 ** 53])(
    'refuses a roster whose sequence is %j',
    async (sequence) => {
      const marks = memoryRosterMark();
      const bad = roster(sequence);
      await expect(instance(() => bad, marks)()).resolves.toEqual(
        refused('OPERATOR_ROSTER_UNVERIFIED'),
      );
    },
  );

  it('refuses while the mark is unknown, as shipped', async () => {
    const one = roster(1);
    for (const capability of [WRITE, READ]) {
      await expect(
        instance(() => one, new NoOperatorRosterMark(), capability)(),
      ).resolves.toEqual(refused('ROSTER_SEQUENCE_UNKNOWN'));
    }
  });

  it('refuses when the mark cannot be read', async () => {
    const one = roster(1);
    const broken: OperatorRosterMarkStore = {
      read: () => Promise.reject(new Error('unreachable')),
      raise: () => Promise.reject(new Error('unreachable')),
    };
    for (const capability of [WRITE, READ]) {
      await expect(instance(() => one, broken, capability)()).resolves.toEqual(
        refused('SOURCE_UNAVAILABLE'),
      );
    }
  });
});

describe('AS-R4-AC5 a roster that does not verify never moves the mark', () => {
  it.each([
    ['signed by a key outside the anchors', { foreignSigner: true }],
    ['not signed', { unsigned: true }],
    [
      'signed for another deployment',
      { target: { ...INSTALLED_TARGET, environment: 'staging' } },
    ],
  ])(
    'refuses a higher roster %s and still admits the earlier one',
    async (_name, forgery) => {
      const marks = memoryRosterMark();
      const earlier = roster(1);
      const forged = rosterFixture({
        ...forgery,
        sequence: 9,
        capabilities: [WRITE, READ],
      }).current();
      await expect(instance(() => earlier, marks)()).resolves.toEqual({
        granted: true,
      });
      await expect(instance(() => forged, marks)()).resolves.toEqual(
        refused('OPERATOR_ROSTER_UNVERIFIED'),
      );
      await expect(instance(() => earlier, marks)()).resolves.toEqual({
        granted: true,
      });
      // The in-memory mark ignores the client it is given.
      await expect(marks.read(new PrismaService())).resolves.toMatchObject({
        sequence: 1,
      });
    },
  );
});

describe('AS-R3-AC2 a read path never records the order', () => {
  it('admits only the recorded roster and never calls raise', async () => {
    const marks = memoryRosterMark();
    const raise = jest.spyOn(marks, 'raise');
    const one = roster(1);
    const two = roster(2);
    const read = (current: OperatorRoster) =>
      instance(() => current, marks, READ)();

    await expect(read(one)).resolves.toEqual(
      refused('ROSTER_SEQUENCE_UNKNOWN'),
    );
    expect(raise).not.toHaveBeenCalled();
    await instance(() => one, marks)();
    await expect(read(one)).resolves.toEqual({ granted: true });
    await expect(read(two)).resolves.toEqual(
      refused('ROSTER_SEQUENCE_UNKNOWN'),
    );
    await instance(() => two, marks)();
    await expect(read(one)).resolves.toEqual(refused('ROSTER_SUPERSEDED'));
    expect(raise).toHaveBeenCalledTimes(2);
  });
});
