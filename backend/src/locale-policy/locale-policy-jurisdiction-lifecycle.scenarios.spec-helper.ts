import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { resolveJurisdiction } from '../settings/locale-policy.helper';
import { localePolicyDigest } from './locale-policy-intent.helper';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  APPROVER,
  DRAFTER,
  NOBODY,
  openFence,
  operators,
} from './locale-policy-variant-lifecycle.scenarios.spec-helper';

const intent = () => `intent-${randomUUID()}`;
const PAST = '2026-01-01T00:00:00.000Z';
const LATER = '2026-02-01T00:00:00.000Z';
const FUTURE = '2999-01-01T00:00:00.000Z';

export function jurisdictionScenarios(
  db: () => PrismaService,
  seedTenant: () => Promise<string>,
): void {
  const service = () =>
    new LocalePolicyJurisdictionLifecycleService(db(), operators, openFence);
  const draftDto = (tenantId: string, over: Record<string, unknown> = {}) => ({
    intent_id: intent(),
    tenant_id: tenantId,
    country_code: 'ZZ',
    matrix_version: 'test-1',
    rights_deadline_policy_ref: 'test-matrix#rights',
    retention_policy_ref: 'test-matrix#retention',
    effective_from: PAST,
    reason: 'synthetic test record',
    supplied_by: 'synthetic counsel',
    ...over,
  });
  const approve = (tenantId: string) => ({
    intent_id: intent(),
    tenant_id: tenantId,
    decision_ref: 'DEC-TEST',
  });
  const publish = async (
    tenantId: string,
    over: Record<string, unknown> = {},
  ) => {
    const draft = await service().draft(DRAFTER, draftDto(tenantId, over));
    return service().publish(APPROVER, draft.id, approve(tenantId));
  };
  const inForce = async (tenantId: string) =>
    (await resolveJurisdiction(db(), tenantId))?.matrix_version ?? null;

  it('[AC2] draft, publish and supersede: the reader follows the head', async () => {
    const tenant = await seedTenant();
    const first = await publish(tenant);
    expect(await inForce(tenant)).toBe('test-1');
    await publish(tenant, {
      matrix_version: 'test-2',
      effective_from: LATER,
      supersedes_profile_id: first.profile_id,
    });
    expect(await inForce(tenant)).toBe('test-2');
  });

  it('[AC2] the drafter cannot publish and a person nobody named is refused', async () => {
    const tenant = await seedTenant();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    await expect(
      service().publish(DRAFTER, draft.id, approve(tenant)),
    ).rejects.toMatchObject({ code: 'LOCALE.CONTROL.SAME_OPERATOR' });
    const refused = { code: 'LOCALE.CONTROL.NOT_AUTHORIZED' };
    await expect(
      service().draft(NOBODY, draftDto(tenant)),
    ).rejects.toMatchObject(refused);
    await expect(
      service().publish(NOBODY, draft.id, approve(tenant)),
    ).rejects.toMatchObject(refused);
    await expect(
      service().listDrafts(NOBODY, { tenant_id: tenant }),
    ).rejects.toMatchObject(refused);
    await expect(
      service().listPublished(NOBODY, { tenant_id: tenant }),
    ).rejects.toMatchObject(refused);
    expect(await inForce(tenant)).toBeNull();
  });

  it('[AC2] stale base, repeated version, repeated publication and a non-later date are refused', async () => {
    const tenant = await seedTenant();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    const first = await service().publish(APPROVER, draft.id, approve(tenant));
    await expect(
      service().publish(APPROVER, draft.id, approve(tenant)),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.ALREADY_PUBLISHED' });
    await expect(
      publish(tenant, { matrix_version: 'test-2', effective_from: LATER }),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.STALE_BASE' });
    await expect(publish(tenant)).rejects.toMatchObject({
      code: 'LOCALE.LIFECYCLE.VERSION_EXISTS',
    });
    await expect(
      publish(tenant, {
        matrix_version: 'test-2',
        supersedes_profile_id: first.profile_id,
      }),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER' });
  });

  it('[AC3] a draft is never read and a future version does not yet replace the one in force', async () => {
    const tenant = await seedTenant();
    await service().draft(DRAFTER, draftDto(tenant));
    expect(await inForce(tenant)).toBeNull();
    const current = await publish(tenant);
    await publish(tenant, {
      matrix_version: 'test-2',
      effective_from: FUTURE,
      supersedes_profile_id: current.profile_id,
    });
    expect(await inForce(tenant)).toBe('test-1');
  });

  it('[AC4] another tenant reads nothing and writes nothing', async () => {
    const tenant = await seedTenant();
    const other = await seedTenant();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    await expect(
      service().publish(APPROVER, draft.id, approve(other)),
    ).rejects.toMatchObject({ status: 404 });
    expect(await inForce(tenant)).toBeNull();
    const published = await service().publish(
      APPROVER,
      draft.id,
      approve(tenant),
    );
    expect(await inForce(other)).toBeNull();
    const mine = { tenant_id: other };
    expect((await service().listDrafts(DRAFTER, mine)).data).toEqual([]);
    expect((await service().listPublished(DRAFTER, mine)).data).toEqual([]);
    await expect(
      service().draft(
        DRAFTER,
        draftDto(other, { supersedes_profile_id: published.profile_id }),
      ),
    ).rejects.toMatchObject({ code: 'LOCALE.LIFECYCLE.STALE_BASE' });
    // The other tenant's line is its own: the same version label publishes.
    await publish(other);
    expect(await inForce(other)).toBe('test-1');
  });

  it('[AC4] a tenant that does not exist takes no draft', async () => {
    await expect(
      service().draft(DRAFTER, draftDto(randomUUID())),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('[AC5] a replayed publication returns the same record', async () => {
    const tenant = await seedTenant();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    const once = approve(tenant);
    const published = await service().publish(APPROVER, draft.id, once);
    await expect(service().publish(APPROVER, draft.id, once)).resolves.toEqual(
      published,
    );
    const list = await service().listPublished(DRAFTER, { tenant_id: tenant });
    expect(list.data).toHaveLength(1);
  });

  const two = async () => [await seedTenant(), await seedTenant()] as const;

  it('[LC-007] a jurisdiction intent is stored with its tenant, never as a platform row', async () => {
    const tenant = await seedTenant();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    const published = await service().publish(
      APPROVER,
      draft.id,
      approve(tenant),
    );
    const records = [draft.id, published.id];
    const stored = await db().locale_policy_jurisdiction_intents.findMany({
      where: { tenant_id: tenant },
      take: 10,
    });
    expect(stored.map((row) => row.record_id).sort()).toEqual(records.sort());
    await expect(
      db().locale_policy_control_intents.findMany({
        where: { record_id: { in: records } },
        take: 10,
      }),
    ).resolves.toEqual([]);
  });

  it('[LC-007] the same intent id in another tenant is that tenant own write', async () => {
    const [tenant, other] = await two();
    const dto = draftDto(tenant);
    const mine = await service().draft(DRAFTER, dto);
    const theirs = await service().draft(DRAFTER, {
      ...dto,
      tenant_id: other,
    });
    expect(theirs.tenant_id).toBe(other);
    expect(theirs.id).not.toBe(mine.id);
    await expect(service().draft(DRAFTER, dto)).resolves.toEqual(mine);
  });

  it('[LC-007] another tenant neither completes nor replays a publication', async () => {
    const [tenant, other] = await two();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    const once = approve(tenant);
    const published = await service().publish(APPROVER, draft.id, once);
    await expect(
      service().publish(APPROVER, draft.id, { ...once, tenant_id: other }),
    ).rejects.toMatchObject({ status: 404 });
    const theirs = await service().listPublished(DRAFTER, { tenant_id: other });
    expect(theirs.data).toEqual([]);
    await expect(service().publish(APPROVER, draft.id, once)).resolves.toEqual(
      published,
    );
  });

  // A stored intent of one tenant that points at another's record: the replay
  // reads inside its own tenant and finds nothing.
  const plant = (
    tenantId: string,
    operation: 'LOCALE_JURISDICTION_DRAFT' | 'LOCALE_JURISDICTION_PUBLISH',
    targetId: string,
    body: { intent_id: string },
    recordId: string,
    actorId: string,
  ) =>
    db().locale_policy_jurisdiction_intents.create({
      data: {
        tenant_id: tenantId,
        actor_id: actorId,
        operation,
        intent_id: body.intent_id,
        effect_digest: localePolicyDigest(operation, targetId, { ...body }),
        record_id: recordId,
      },
    });

  it('[LC-007] a draft replay never returns another tenant draft', async () => {
    const [tenant, other] = await two();
    const mine = await service().draft(DRAFTER, draftDto(tenant));
    const dto = draftDto(other);
    await plant(
      other,
      'LOCALE_JURISDICTION_DRAFT',
      other,
      dto,
      mine.id,
      DRAFTER,
    );
    await expect(service().draft(DRAFTER, dto)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('[LC-007] a publication replay never returns another tenant publication', async () => {
    const [tenant, other] = await two();
    const draft = await service().draft(DRAFTER, draftDto(tenant));
    const published = await service().publish(
      APPROVER,
      draft.id,
      approve(tenant),
    );
    const dto = approve(other);
    await plant(
      other,
      'LOCALE_JURISDICTION_PUBLISH',
      draft.id,
      dto,
      published.id,
      APPROVER,
    );
    await expect(
      service().publish(APPROVER, draft.id, dto),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('[AC5] a replayed write is applied once and lists paginate', async () => {
    const tenant = await seedTenant();
    const dto = draftDto(tenant);
    const first = await service().draft(DRAFTER, dto);
    await expect(service().draft(DRAFTER, dto)).resolves.toEqual(first);
    await service().draft(DRAFTER, draftDto(tenant));
    const page = await service().listDrafts(DRAFTER, {
      tenant_id: tenant,
      limit: 1,
    });
    expect(page.meta.complete).toBe(false);
    const rest = await service().listDrafts(DRAFTER, {
      tenant_id: tenant,
      after: page.meta.nextCursor as string,
    });
    expect(rest.data).toHaveLength(1);
    expect(rest.meta.complete).toBe(true);
  });
}
