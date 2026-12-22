/** Feature 30 FR-053, AS-R2-AC5: an older roster is refused once a newer one verifies. */
import { Logger } from '@nestjs/common';
import {
  NoOperatorRosterMark,
  type OperatorRoster,
  type OperatorRosterMarkStore,
} from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import {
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

const roster = (sequence: unknown, entry?: Record<string, unknown>) =>
  rosterFixture({
    sequence,
    entry,
    capabilities: ['release.manifest.read'],
  }).current();

/** Two instances of the backend that share one mark. */
function instance(
  current: () => OperatorRoster,
  marks: OperatorRosterMarkStore,
) {
  const resolver = new AuthoritySourceResolver(
    {
      profiles: {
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
  return () =>
    resolver.decide({ capability: 'release.manifest.read', personId: 'op-1' });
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

  it('raises the mark even when the newer roster does not name the caller', async () => {
    const marks = memoryRosterMark();
    const older = roster(1);
    const newer = roster(2, { person_id: 'op-2' });
    await expect(instance(() => newer, marks)()).resolves.toEqual(
      refused('NOT_ON_ROSTER'),
    );
    await expect(instance(() => older, marks)()).resolves.toEqual(
      refused('ROSTER_SUPERSEDED'),
    );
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
    await expect(
      instance(() => one, new NoOperatorRosterMark())(),
    ).resolves.toEqual(refused('ROSTER_SEQUENCE_UNKNOWN'));
  });

  it('refuses when the mark cannot be read', async () => {
    const one = roster(1);
    const broken: OperatorRosterMarkStore = {
      raise: () => Promise.reject(new Error('unreachable')),
    };
    await expect(instance(() => one, broken)()).resolves.toEqual(
      refused('SOURCE_UNAVAILABLE'),
    );
  });
});
