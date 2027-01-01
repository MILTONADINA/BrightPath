/**
 * Feature 80 FR-023.a / FR-023.b: the duty decision, the producer authority,
 * the pages and what a refusal proves. The whole way runs in
 * release-evidence-duty.repo-contract.test.ts.
 */
import { handlerRequest } from '../../auth/duty-conflicts/injected-double.spec-helper';
import * as proof from '../../auth/mfa-session-proof.helper';
import * as operator from '../../auth/role-grants/authority-source.operator.helper';
import { OperatorReleaseEvidenceProducerAuthority } from './operator-release-evidence-producer.authority';
import {
  RELEASE_EVIDENCE_RECORD_DUTY as RECORD,
  ReleaseEvidenceDuty,
} from './release-evidence-duty';
import { ReleaseEvidenceListService } from './release-evidence-list.service';
import { ReleaseEvidenceRecordService } from './release-evidence-record.service';
import { ReleaseEvidenceController } from './release-evidence.controller';
import {
  ARTIFACT,
  CATALOGUE,
  fakeStore,
  PRODUCER,
  RELEASE,
  validBody,
} from './release-evidence.spec-helper';

const signed = (user: Record<string, unknown>) =>
  handlerRequest({ user: { sub: 'op-1', sessionId: 's-1', ...user } });
const req = signed({});
const tx = {} as never;

const refusalOf = jest.spyOn(operator, 'operatorRefusal');
const elevation = jest.spyOn(proof, 'loadSessionElevation');
const proven = (minutes: number) =>
  ({ elevatedAtMs: Date.now() - minutes * 60_000 }) as never;
const duty = new ReleaseEvidenceDuty({} as never, {} as never, {} as never);

beforeEach(() => {
  refusalOf.mockReset().mockResolvedValue(null);
  elevation.mockReset().mockResolvedValue(proven(0));
});

describe('the release evidence duty', () => {
  it.each([
    ['no person, as a release pipeline token', signed({ sub: undefined })],
    ['a support session', signed({ actorSub: 'admin-1' })],
  ])('refuses %s before reading anything', async (_who, request) => {
    await expect(duty.holder(request, RECORD)).resolves.toBeNull();
    expect(refusalOf).not.toHaveBeenCalled();
  });

  it('refuses whoever the roster and stored grant do not name, without asking for a factor', async () => {
    refusalOf.mockResolvedValue('NOT_ON_ROSTER');
    await expect(duty.holder(req, RECORD)).resolves.toBeNull();
    expect(elevation).not.toHaveBeenCalled();
  });

  it.each([
    ['a write, before its transaction', { writes: true }, true, false],
    ['a write, inside it', { writes: true, tx }, false, false],
    ['a read of the record duty, as the menu does', {}, false, true],
  ])(
    'FR-056 the roster order: %s',
    async (_name, question, records, previews) => {
      await expect(duty.holder(req, RECORD, question)).resolves.toBe('op-1');
      expect(refusalOf.mock.calls[0][1]).toMatchObject({ records, previews });
    },
  );

  it('FR-056 a read of the read duty takes only a recorded order', async () => {
    await duty.holder(req, 'security.release_evidence.read');
    expect(refusalOf.mock.calls[0][1]).toMatchObject({
      records: false,
      previews: false,
    });
  });

  it.each([
    ['none', null, undefined],
    ['older than the write window', proven(6), 5 * 60_000],
  ])('asks for a factor when it is %s', async (_name, held, maxProofAgeMs) => {
    elevation.mockResolvedValue(held);
    await expect(
      duty.holder(req, RECORD, { maxProofAgeMs }),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
  });

  it('a session with no id has no factor', async () => {
    elevation.mockResolvedValue(null);
    await expect(
      duty.holder(signed({ sessionId: undefined }), RECORD),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    expect(elevation).toHaveBeenCalledWith(expect.anything(), 'op-1', null);
  });

  it('the producer is the platform operator holder, and nobody else', async () => {
    const authority = new OperatorReleaseEvidenceProducerAuthority(duty);
    await expect(authority.authorise(req)).resolves.toEqual({
      producerId: 'op-1',
      producerKind: 'PLATFORM_OPERATOR',
    });
    refusalOf.mockResolvedValue('OPERATOR_GRANT_NOT_LIVE');
    await expect(authority.authorise(req, tx)).resolves.toBeNull();
  });
});

describe('what a refused recording proves', () => {
  const recording = async (
    answers: unknown[],
    store?: Awaited<ReturnType<typeof fakeStore>>,
  ) => {
    const authorise = jest.fn();
    for (const answer of answers) authorise.mockResolvedValueOnce(answer);
    const given = store ?? (await fakeStore());
    return new ReleaseEvidenceRecordService(given.prisma, { authorise });
  };

  it.each([
    ['before the transaction', [null]],
    ['after the lock', [PRODUCER, null]],
  ])('refused %s: nothing was written', async (_when, answers) => {
    const service = await recording(answers);
    await expect(service.record(req, validBody())).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.DENIED',
      provenNoEffect: true,
    });
  });

  it('a stored answer refused after a lost race wrote nothing either', async () => {
    const store = await fakeStore();
    await (
      await recording([PRODUCER, PRODUCER], store)
    ).record(req, validBody());
    store.hideIntentOnce = true;
    const late = await recording([PRODUCER, PRODUCER, null], store);
    await expect(late.record(req, validBody())).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.DENIED',
      provenNoEffect: true,
    });
    expect(store.records).toHaveLength(1);
  });
});

describe('the pages and their routes', () => {
  const row = (id: string, successor: string | null) => ({
    id,
    release_manifest_digest: RELEASE,
    artifact_digest: ARTIFACT,
    catalogue_digest: CATALOGUE,
    surface: 'backend',
    tree_hash: 'c'.repeat(40),
    kind: 'SCAN',
    result: 'PASS',
    population_count: 1,
    recorded_by: 'op-1',
    recorded_by_kind: 'PLATFORM_OPERATOR',
    captured_at: new Date(0),
    supersedes_id: null,
    superseded_by: successor ? { id: successor } : null,
  });
  const release = (id: string, artifact: string) => ({
    id,
    manifest_id: id,
    manifest_digest: RELEASE,
    generation: 1,
    artifact_manifest_id: artifact,
    catalogue_digest: CATALOGUE,
  });
  const records = jest.fn();
  const releases = jest.fn();
  const holder = jest.fn();
  const lists = new ReleaseEvidenceListService(
    {
      release_evidence: { findMany: records },
      release_profile_manifests: { findMany: releases },
    } as never,
    { holder } as never,
  );
  const record = jest.fn();
  const controller = new ReleaseEvidenceController({ record } as never, lists);

  beforeEach(() => {
    holder.mockReset().mockResolvedValue('op-1');
    records.mockReset().mockResolvedValue([row('a', null), row('b', 'a')]);
    releases
      .mockReset()
      .mockResolvedValue([release('r1', ARTIFACT), release('r2', 'unbound')]);
  });

  it('pages the records by keyset and names what replaced each', async () => {
    const first = await controller.listRecords(req, { limit: 1 });
    expect(first).toMatchObject({
      pagination: 'LIVE_KEYSET',
      next_cursor: 'a',
      items: [{ id: 'a', superseded_by_id: null }],
    });
    const next = await controller.listRecords(req, {
      cursor: 'a',
      surface: 'backend',
    });
    expect(next.next_cursor).toBeNull();
    expect(next.items[1].superseded_by_id).toBe('a');
    expect(records.mock.calls[1][0]).toMatchObject({
      where: { surface: 'backend' },
      cursor: { id: 'a' },
      skip: 1,
      take: 26,
    });
  });

  it('offers only a release a record can bind to', async () => {
    const page = await controller.listReleases(req, {});
    expect(page.items.map((r) => r.manifest_id)).toEqual(['r1']);
    expect(page.next_cursor).toBeNull();
    const short = await controller.listReleases(req, { limit: 1 });
    expect(short.next_cursor).toBe('r1');
  });

  it('refuses a caller without the duty', async () => {
    holder.mockResolvedValue(null);
    await expect(controller.listRecords(req, {})).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.DENIED',
    });
    await expect(controller.listReleases(req, {})).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.DENIED',
    });
    expect(records).not.toHaveBeenCalled();
  });

  it('the recording route asks for the request key', () => {
    expect(() => controller.record(req, validBody())).toThrow();
    void controller.record(req, validBody(), validBody().intent_id);
    expect(record).toHaveBeenCalledTimes(1);
  });
});
