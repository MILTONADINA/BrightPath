import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { variantsForInstitution } from '../settings/locale-policy.helper';
import type { ControlPlaneAuthorityPort } from './locale-policy-authority.ports';
import { admittedVariant } from './locale-policy-level-structure.helper';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';
import type { LocalePolicyWriteFence } from './locale-policy-write-fence';

/** Two operators who may draft and approve, and one person nobody named. */
export const DRAFTER: string = randomUUID();
export const APPROVER: string = randomUUID();
export const NOBODY: string = randomUUID();

export const operators: ControlPlaneAuthorityPort = {
  mayDraft: (_family, id) => Promise.resolve([DRAFTER, APPROVER].includes(id)),
  mayApprove: (_family, id) =>
    Promise.resolve([DRAFTER, APPROVER].includes(id)),
};

/** The lock and second factor have their own tests over HTTP (LC-009). */
export const openFence: LocalePolicyWriteFence = {
  hold: () => Promise.resolve(),
};

const intent = () => `intent-${randomUUID()}`;
const PAST = '2026-01-01T00:00:00.000Z';
const LATER = '2026-02-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

export function variantScenarios(db: () => PrismaService): void {
  const service = () =>
    new LocalePolicyVariantLifecycleService(db(), operators, openFence);
  const draftDto = (over: Record<string, unknown> = {}) => ({
    intent_id: intent(),
    kind: 'curriculum' as const,
    code: `C${randomUUID().slice(0, 8)}`,
    name: 'Example schema',
    version: '1',
    institution_types: ['school'],
    availability: 'admitted' as const,
    effective_from: PAST,
    reason: 'synthetic test record',
    ...over,
  });
  const publishDto = () => ({ intent_id: intent(), decision_ref: 'DEC-TEST' });
  const publish = async (over: Record<string, unknown> = {}) => {
    const draft = await service().draft(DRAFTER, draftDto(over));
    return service().publish(APPROVER, draft.id, publishDto());
  };
  const read = (id: string) => admittedVariant(db(), id, 'school');
  const listed = async () =>
    (await variantsForInstitution(db(), 'school')).variants.map((v) => v.id);

  it('[AC2] draft, publish and supersede: each published version is kept and only the head is in force', async () => {
    const code = `S${randomUUID().slice(0, 8)}`;
    const first = await publish({ code });
    await expect(read(first.variant_id)).resolves.toMatchObject({
      id: first.variant_id,
    });
    const second = await publish({
      code,
      version: '2',
      effective_from: LATER,
      supersedes_variant_id: first.variant_id,
    });
    await expect(read(second.variant_id)).resolves.toMatchObject({
      id: second.variant_id,
    });
    await expect(read(first.variant_id)).rejects.toMatchObject({
      refusal: 'VARIANT_UNAVAILABLE',
    });
    expect(await listed()).toContain(second.variant_id);
    expect(await listed()).not.toContain(first.variant_id);
  });

  it('[AC2] the drafter cannot publish their own draft', async () => {
    const draft = await service().draft(DRAFTER, draftDto());
    await expect(
      service().publish(DRAFTER, draft.id, publishDto()),
    ).rejects.toMatchObject({ code: 'LOCALE.CONTROL.SAME_OPERATOR' });
  });

  it('[AC2] a person without authority can neither draft, publish nor list', async () => {
    const draft = await service().draft(DRAFTER, draftDto());
    const refused = { code: 'LOCALE.CONTROL.NOT_AUTHORIZED' };
    await expect(service().draft(NOBODY, draftDto())).rejects.toMatchObject(
      refused,
    );
    await expect(
      service().publish(NOBODY, draft.id, publishDto()),
    ).rejects.toMatchObject(refused);
    await expect(service().listDrafts(NOBODY, {})).rejects.toMatchObject(
      refused,
    );
    await expect(service().listPublished(NOBODY, {})).rejects.toMatchObject(
      refused,
    );
  });

  it('[AC2] a draft publishes once, a stale base and a non-later effective date are refused', async () => {
    const code = `T${randomUUID().slice(0, 8)}`;
    const draft = await service().draft(DRAFTER, draftDto({ code }));
    const first = await service().publish(APPROVER, draft.id, publishDto());
    await expect(
      service().publish(APPROVER, draft.id, publishDto()),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.ALREADY_PUBLISHED' });
    await expect(
      publish({ code, version: '2', effective_from: LATER }),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.STALE_BASE' });
    await expect(
      publish({ code, version: '1', effective_from: LATER }),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.VERSION_EXISTS' });
    await expect(
      publish({
        code,
        version: '2',
        supersedes_variant_id: first.variant_id,
      }),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER' });
  });

  it('[AC2] a draft cannot name a version of another line as superseded', async () => {
    const other = await publish();
    await expect(
      service().draft(
        DRAFTER,
        draftDto({ supersedes_variant_id: other.variant_id }),
      ),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.STALE_BASE' });
  });

  it('[AC3] a draft is never read and a future version does not yet replace the one in force', async () => {
    const code = `F${randomUUID().slice(0, 8)}`;
    const before = await listed();
    await service().draft(DRAFTER, draftDto({ code }));
    expect(await listed()).toEqual(before);
    const current = await publish({ code });
    const next = await publish({
      code,
      version: '2',
      effective_from: FUTURE,
      supersedes_variant_id: current.variant_id,
    });
    await expect(read(current.variant_id)).resolves.toMatchObject({
      id: current.variant_id,
    });
    await expect(read(next.variant_id)).rejects.toMatchObject({
      refusal: 'VARIANT_UNAVAILABLE',
    });
    expect(await listed()).toContain(current.variant_id);
    expect(await listed()).not.toContain(next.variant_id);
  });

  it('[AC5] a replayed write is applied once and a reused intent with another body is refused', async () => {
    const dto = draftDto();
    const first = await service().draft(DRAFTER, dto);
    await expect(service().draft(DRAFTER, dto)).resolves.toEqual(first);
    await expect(
      service().draft(DRAFTER, { ...dto, name: 'Another' }),
    ).rejects.toMatchObject({ refusal: 'IDEMPOTENCY_KEY_REUSED' });
    const approve = publishDto();
    const published = await service().publish(APPROVER, first.id, approve);
    await expect(
      service().publish(APPROVER, first.id, approve),
    ).resolves.toEqual(published);
    const drafts = await service().listDrafts(DRAFTER, { limit: 100 });
    expect(drafts.data.filter((d) => d.code === dto.code)).toHaveLength(1);
  });

  it('[AC2] every write records one control-plane audit fact; a replay records none', async () => {
    const dto = draftDto();
    const draft = await service().draft(DRAFTER, dto);
    await service().draft(DRAFTER, dto);
    const approve = publishDto();
    const published = await service().publish(APPROVER, draft.id, approve);
    await service().publish(APPROVER, draft.id, approve);
    const facts = (id: string) =>
      db().control_plane_audit_facts.findMany({
        where: { resource_id: id },
        take: 10,
      });
    await expect(facts(draft.id)).resolves.toMatchObject([
      { action: 'LOCALE_VARIANT_DRAFT', actor_id: DRAFTER },
    ]);
    await expect(facts(published.id)).resolves.toMatchObject([
      { action: 'LOCALE_VARIANT_PUBLISH', actor_id: APPROVER },
    ]);
  });

  it('[AC5] lists are keyset-paginated and declare completeness', async () => {
    await publish();
    await publish();
    const one = await service().listDrafts(DRAFTER, { limit: 1 });
    expect(one.data).toHaveLength(1);
    expect(one.meta.complete).toBe(false);
    const two = await service().listDrafts(DRAFTER, {
      limit: 1,
      after: one.meta.nextCursor as string,
    });
    expect(two.data[0].id).not.toBe(one.data[0].id);
    const published = await service().listPublished(APPROVER, { limit: 1 });
    expect(published.data).toHaveLength(1);
  });
}
