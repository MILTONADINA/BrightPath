/**
 * Feature 30 FR-062: the drafts service's write, replay and race paths. The
 * same service runs against the replayed migration chain in
 * auth/role-grants/authority-source.operator-drafts.repo-contract.test.ts.
 */
import { Prisma } from '@prisma/client';
import { releaseManifestDraft } from './operator-draft.helper';
import { OperatorDraftsService } from './operator-drafts.service';
import { built } from '../auth/role-grants/authority-source.di.spec-helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';

const ACTOR = 'actor-1';
const draft = releaseManifestDraft('{"cohort_key":"pilot"}');
type Row = Record<string, unknown>;

const serviceOver = (
  delegates: object,
  requireOperatorAtEffect: jest.Mock = jest.fn(() => Promise.resolve()),
) =>
  built(
    OperatorDraftsService,
    { provide: PrismaService, useValue: delegates },
    { provide: AuthoritySourceResolver, useValue: { requireOperatorAtEffect } },
  );

async function world(authority?: jest.Mock) {
  const rows: Row[] = [];
  const create = jest.fn(({ data }: { data: Row }) => {
    const row = { id: 'd1', created_at: new Date(0), ...data };
    rows.push(row);
    return Promise.resolve(row);
  });
  const audit = jest.fn(() => Promise.resolve({ id: 'f1' }));
  const findUnique = jest.fn(({ where }: { where: Row }) =>
    Promise.resolve(
      rows.find((row) => row.intent_id === where.intent_id) ?? null,
    ),
  );
  const tx = {
    platform_operator_drafts: { create, findUnique },
    control_plane_audit_facts: { create: audit },
  };
  const prisma = {
    ...tx,
    $transaction: (run: (t: typeof tx) => unknown) => Promise.resolve(run(tx)),
  };
  return {
    rows,
    create,
    audit,
    findUnique,
    tx,
    service: await serviceOver(prisma, authority),
  };
}

const duplicate = () =>
  new Prisma.PrismaClientKnownRequestError('duplicate', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('FR-062 operator drafts service', () => {
  it('asks the signed duty inside the write, and stores nothing once it has ended', async () => {
    const authority = jest.fn(() => Promise.reject(new Error('duty ended')));
    const w = await world(authority);
    await expect(w.service.submit(ACTOR, draft, 'intent-1')).rejects.toThrow(
      'duty ended',
    );
    expect(authority).toHaveBeenCalledWith(
      w.tx,
      ACTOR,
      'release.manifest.draft',
    );
    expect(w.create).not.toHaveBeenCalled();
    expect(w.audit).not.toHaveBeenCalled();
  });

  it('stores the drafter and the exact content, with one audit fact', async () => {
    const w = await world();
    const view = await w.service.submit(ACTOR, draft, 'intent-1');
    expect(view).toEqual({
      id: 'd1',
      kind: 'RELEASE_MANIFEST',
      content_digest: draft.digest,
      created_at: new Date(0),
    });
    expect(w.rows[0]).toMatchObject({
      drafted_by: ACTOR,
      content: draft.content,
      intent_id: 'intent-1',
    });
    const data: unknown = expect.objectContaining({
      action: 'operator.draft.stored',
      actor_id: ACTOR,
      details: { kind: 'RELEASE_MANIFEST' },
    });
    expect(w.audit).toHaveBeenCalledWith({ data, select: { id: true } });
  });

  it('replays one intent without a second write and refuses it to another', async () => {
    const w = await world();
    const first = await w.service.submit(ACTOR, draft, 'intent-1');
    await expect(w.service.submit(ACTOR, draft, 'intent-1')).resolves.toEqual(
      first,
    );
    await expect(
      w.service.submit('actor-2', draft, 'intent-1'),
    ).rejects.toMatchObject({ code: 'PROFILE.INTENT.CONFLICT' });
    expect(w.create).toHaveBeenCalledTimes(1);
  });

  it('answers the committed draft when a concurrent write won the intent', async () => {
    const w = await world();
    const first = await w.service.submit(ACTOR, draft, 'intent-1');
    w.findUnique.mockResolvedValueOnce(null);
    w.create.mockRejectedValueOnce(duplicate());
    await expect(w.service.submit(ACTOR, draft, 'intent-1')).resolves.toEqual(
      first,
    );
  });

  it.each([
    ['their own draft of this content', [{ drafted_by: ACTOR }], ACTOR],
    ['another drafter', [{ drafted_by: 'actor-2' }], 'actor-2'],
    [
      'themself among several drafters',
      [{ drafted_by: 'actor-2' }, { drafted_by: ACTOR }],
      ACTOR,
    ],
    ['nobody when nothing is stored', [], undefined],
  ])('names %s as the drafter', async (_name, stored, expected) => {
    const findFirst = jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(
        stored.find(
          (row) =>
            where.drafted_by === undefined ||
            row.drafted_by === where.drafted_by,
        ) ?? null,
      ),
    );
    const service = await serviceOver({
      platform_operator_drafts: { findFirst },
    });
    await expect(service.drafterFor(ACTOR, draft)).resolves.toBe(expected);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      kind: 'RELEASE_MANIFEST',
      content_digest: draft.digest,
      drafted_by: ACTOR,
    });
  });

  it('passes on a duplicate it cannot replay and any other failure', async () => {
    const w = await world();
    const raced = duplicate();
    w.create.mockRejectedValueOnce(raced);
    await expect(w.service.submit(ACTOR, draft, 'intent-2')).rejects.toBe(
      raced,
    );
    const broken = new Error('unreachable');
    w.create.mockRejectedValueOnce(broken);
    await expect(w.service.submit(ACTOR, draft, 'intent-3')).rejects.toBe(
      broken,
    );
  });
});
