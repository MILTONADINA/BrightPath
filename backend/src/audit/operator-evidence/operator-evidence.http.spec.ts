/**
 * Feature 55 US-55.5 (J140): the real HTTP routes, controller, access service,
 * grant adapter, source resolver and signed-roster check over an in-memory
 * store. The provider token check is the one stand-in.
 */
import { Logger } from '@nestjs/common';
import { NOW } from '../../auth/role-grants/authority-source.spec-helper';
import {
  OPERATION,
  OUTSIDER,
  operatorEvidenceWorld,
} from './operator-evidence.spec-helper';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type Row = Record<string, any>;

const body = (extra: Row = {}) => ({
  intent_id: '66666666-6666-4666-8666-666666666666',
  operation_id: OPERATION,
  link_kind: 'evidence',
  evidence_kind: 'contract_test',
  result_digest: 'a'.repeat(64),
  ...extra,
});
const PATH = '/audit/operation-evidence';

describe('US-55.5 operator operation evidence', () => {
  it('records a digest for the running build and shows it as present', async () => {
    const w = await operatorEvidenceWorld();
    const made = await w.http().post(`${PATH}/records`).send(body());
    expect(made.status).toBe(201);
    const read = await w
      .http()
      .get(`${PATH}/records`)
      .query({ operation_id: OPERATION });
    expect(read.body.verdict.evidence.contract_test).toBe('present');
    expect(read.body.verdict.evidence.dto_test).toBe('missing');
    expect(read.body.records).toHaveLength(1);
    expect(w.data.links[0].reference).toBe(`sha256:${'a'.repeat(64)}`);
    const page = await w.http().get(`${PATH}/catalogue`).query({ limit: 2 });
    expect(page.body.data).toHaveLength(2);
  });

  it('replays the same intent and refuses it with other content', async () => {
    const w = await operatorEvidenceWorld();
    await w.http().post(`${PATH}/records`).send(body()).expect(201);
    const again = await w.http().post(`${PATH}/records`).send(body());
    expect(again.body.replayed).toBe(true);
    await w
      .http()
      .post(`${PATH}/records`)
      .send(body({ result_digest: 'b'.repeat(64) }))
      .expect(409);
    expect(w.data.links).toHaveLength(1);
  });

  it('supersedes only the current record, which stays stored', async () => {
    const w = await operatorEvidenceWorld();
    const first = await w.http().post(`${PATH}/records`).send(body());
    const next = body({
      intent_id: '77777777-7777-4777-8777-777777777777',
      result_digest: 'b'.repeat(64),
    });
    await w.http().post(`${PATH}/records`).send(next).expect(409);
    await w
      .http()
      .post(`${PATH}/records`)
      .send({ ...next, supersedes_id: first.body.record.id })
      .expect(201);
    expect(w.data.links).toHaveLength(2);
    const read = await w
      .http()
      .get(`${PATH}/records`)
      .query({ operation_id: OPERATION });
    expect(read.body.records.map((r: Row) => r.result_digest)).toEqual([
      'b'.repeat(64),
    ]);
  });

  it.each([
    ['no stored grant', { platformGrant: false }],
    ['a role label and no roster duty', { rostered: false }],
    ['a missing step-up', { stepUp: false }],
    ['a step-up that ran out during the wait', { stepUpAfterLock: false }],
    ['a grant that ended during the wait', { grantAfterLock: false }],
  ])('refuses %s and writes nothing', async (_name, options) => {
    const w = await operatorEvidenceWorld(options);
    await w.http().post(`${PATH}/records`).send(body()).expect(403);
    expect(w.data.links).toHaveLength(0);
  });

  it('refuses another person and a support session on every route', async () => {
    for (const change of [{ sub: OUTSIDER }, { actorSub: OUTSIDER }]) {
      const w = await operatorEvidenceWorld();
      Object.assign(w.user, change);
      await w.http().get(PATH).expect(403);
      await w.http().get(`${PATH}/catalogue`).expect(403);
      await w.http().post(`${PATH}/records`).send(body()).expect(403);
      expect(w.data.links).toHaveLength(0);
    }
  });

  it.each([undefined, 'not-a-commit'])(
    'refuses to write when the build commit is %s',
    async (commit) => {
      const w = await operatorEvidenceWorld({ commit: commit ?? '' });
      await w.http().post(`${PATH}/records`).send(body()).expect(503);
      expect(w.data.links).toHaveLength(0);
    },
  );

  it('accepts a digest and a kind only', async () => {
    const w = await operatorEvidenceWorld();
    for (const bad of [
      { result_digest: 'https://example.test/result' },
      { reference: 'https://example.test/result' },
      { evidence_kind: undefined },
    ]) {
      const answer = await w.http().post(`${PATH}/records`).send(body(bad));
      expect(answer.status).toBeGreaterThanOrEqual(400);
    }
    expect(w.data.links).toHaveLength(0);
  });

  it('does not replay a stored answer past a second factor that ran out', async () => {
    const options = { stepUp: true };
    const w = await operatorEvidenceWorld(options);
    w.replay.stored = true;
    await w.http().post(`${PATH}/records`).send(body()).expect(201);
    options.stepUp = false;
    await w.http().post(`${PATH}/records`).send(body()).expect(403);
  });

  it('does not replay a stored answer past an ended grant', async () => {
    const options = { platformGrant: true };
    const w = await operatorEvidenceWorld(options);
    w.replay.stored = true;
    await w.http().post(`${PATH}/records`).send(body()).expect(201);
    options.platformGrant = false;
    await w.http().post(`${PATH}/records`).send(body()).expect(403);
  });

  it.each([
    ['a step-up that ran out', { stepUpAfterLock: false }],
    ['a grant that ended', { grantAfterLock: false }],
  ])(
    'marks %s during the wait as proven without effect',
    async (_, options) => {
      const w = await operatorEvidenceWorld(options);
      await w.http().post(`${PATH}/records`).send(body()).expect(403);
      expect(w.thrown[0]).toMatchObject({ provenNoEffect: true });
    },
  );
});
