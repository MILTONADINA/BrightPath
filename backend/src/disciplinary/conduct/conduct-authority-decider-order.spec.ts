/**
 * Feature 60 FR-022: the actor's nomination is decided before the record a
 * step names is read, so a refusal never tells whether that record exists.
 */
import { Logger } from '@nestjs/common';
import {
  actor,
  KINDS,
  nominationFor,
  prepare,
  uid,
  type Kind,
} from './conduct-authority-db.spec-helper';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const UNKNOWN_ID = uid(999);
const UNNAMED = uid(40);
const ON_A_RECORD = KINDS.filter(
  (kind) => !kind.endsWith('issue') && !kind.endsWith('appoint'),
);
const tableOf = (kind: Kind) =>
  kind.startsWith('purpose.')
    ? 'conduct_purpose_grants'
    : 'conduct_safety_assignments';

interface Answer {
  status?: number;
  code?: string;
  message?: string;
}
async function answer(step: Promise<unknown>): Promise<Answer> {
  try {
    await step;
    return { status: 201 };
  } catch (error) {
    const { status, response, message } = error as {
      status?: number;
      response?: { code?: string };
      message?: string;
    };
    return { status, code: response?.code, message };
  }
}

describe.each(ON_A_RECORD)('FR-022 %s order', (kind) => {
  it('answers a person named for nothing alike for a real and an unknown id, reading no record', async () => {
    const stranger = { ...actor, principalId: UNNAMED };
    const real = prepare(kind);
    const onReal = await answer(real.run(stranger));
    const unknown = prepare(kind);
    unknown.setId(UNKNOWN_ID);
    const onUnknown = await answer(unknown.run(stranger));
    expect(onReal).toMatchObject({ status: 403 });
    expect(onUnknown).toEqual(onReal);
    for (const w of [real, unknown])
      expect(w.db.queries.filter((q) => q.table === tableOf(kind))).toEqual([]);
  });
});

/** Named for one of the two assignment families only. */
function onlyNamedFor(
  w: ReturnType<typeof prepare>,
  family: 'safety' | 'retention',
) {
  const other = family === 'safety' ? 'retention' : 'safety';
  const dropped = nominationFor(`${other}.appoint`);
  w.db.tables.access_grants = w.db
    .rows('access_grants')
    .filter((row) => row.id !== dropped);
  return { ...w.input, authority_grant_id: nominationFor(`${family}.appoint`) };
}

it.each([
  ['safety', 'retention.revoke'],
  ['safety', 'retention.reinstate'],
  ['retention', 'safety.revoke'],
  ['retention', 'safety.reinstate'],
] as const)(
  'a %s approver gets the same answer on a %s record as on no record, and changes nothing',
  async (family, kind) => {
    const real = prepare(kind);
    const onReal = await answer(real.run(actor, onlyNamedFor(real, family)));
    const unknown = prepare(kind);
    unknown.setId(UNKNOWN_ID);
    const onUnknown = await answer(
      unknown.run(actor, onlyNamedFor(unknown, family)),
    );
    expect(onReal).toMatchObject({ status: 403 });
    expect(onUnknown).toEqual(onReal);
    expect(real.db.rows('conduct_authority_events')).toEqual([]);
    expect(real.db.rows('conduct_safety_assignments')[0]).toMatchObject({
      version: 1,
    });
  },
);

it.each(ON_A_RECORD)(
  'a person named for every family still gets "not found" for an unknown id (%s)',
  async (kind) => {
    const w = prepare(kind);
    w.setId(UNKNOWN_ID);
    await expect(answer(w.run())).resolves.toMatchObject({ status: 404 });
  },
);
