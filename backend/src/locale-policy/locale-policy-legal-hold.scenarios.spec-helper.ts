import { randomUUID } from 'node:crypto';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { NamedApproverPort } from './locale-policy-authority.ports';
import { activeHold, executeItem } from './locale-policy-erasure.helper';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { openFence } from './locale-policy-variant-lifecycle.scenarios.spec-helper';

/** STAFF drafts; STAFF, FIRST and SECOND were named by every school (LH-2). */
export const STAFF: string = randomUUID();
export const FIRST: string = randomUUID();
export const SECOND: string = randomUUID();
export const UNNAMED: string = randomUUID();

export const approvers: NamedApproverPort = {
  isNamedApprover: (_school, family, person) =>
    Promise.resolve(
      family === 'privacy.legal_hold' &&
        [STAFF, FIRST, SECOND].includes(person),
    ),
};

export interface School {
  tenantId: string;
  organizationId: string;
}

const intent = () => `intent-${randomUUID()}`;
const actor = (school: School, actorId: string) => ({
  sessionId: 'session-test',
  tenantId: school.tenantId,
  actorId,
  scope: { tenantWide: false, organizationIds: [school.organizationId] },
});

export function legalHoldScenarios(
  db: () => PrismaService,
  seedSchool: (tenantId?: string) => Promise<School>,
): void {
  const service = () =>
    new LocalePolicyLegalHoldService(db(), approvers, openFence);
  const draftDto = (school: School, over: Record<string, unknown> = {}) => ({
    intent_id: intent(),
    organization_id: school.organizationId,
    subject_ref: randomUUID(),
    ground: 'synthetic ground',
    authority: 'synthetic authority',
    reason: 'synthetic test record',
    ...over,
  });
  const draft = (school: School, over: Record<string, unknown> = {}) =>
    service().draft(actor(school, STAFF), draftDto(school, over));
  const publish = (school: School, draftId: string, who = FIRST) =>
    service().publish(actor(school, who), draftId, school.organizationId, {
      intent_id: intent(),
    });
  const place = async (school: School, over: Record<string, unknown> = {}) =>
    publish(school, (await draft(school, over)).id);
  const lift = (school: School, holdId: string, who = SECOND) =>
    service().lift(actor(school, who), holdId, school.organizationId, {
      intent_id: intent(),
      reason: 'synthetic lift',
      evidence_ref: 'evidence-test',
    });
  const held = async (school: School, subject: string) =>
    Boolean(await activeHold(db(), school, subject, new Date()));
  const refused = (code: string) => ({ code });

  it('[AC2] a published hold is in force; a different named person lifts it as its own step', async () => {
    const school = await seedSchool();
    const hold = await place(school);
    expect(hold).toMatchObject({ placed_by: FIRST, in_force: true });
    expect(await held(school, hold.subject_ref)).toBe(true);
    await expect(lift(school, hold.id, FIRST)).rejects.toMatchObject(
      refused('LOCALE.HOLD.LIFT_BY_PLACER'),
    );
    await expect(lift(school, hold.id, UNNAMED)).rejects.toMatchObject(
      refused('LOCALE.APPROVER.NOT_NAMED'),
    );
    expect(await held(school, hold.subject_ref)).toBe(true);
    const lifted = await lift(school, hold.id);
    expect(lifted).toMatchObject({ in_force: false });
    expect(await held(school, hold.subject_ref)).toBe(false);
    await expect(lift(school, hold.id)).rejects.toMatchObject(
      refused('LOCALE.HOLD.NOT_ACTIVE'),
    );
  });

  it('[AC2] the drafter cannot publish and a person nobody named is refused, both with the invite prompt', async () => {
    const school = await seedSchool();
    const record = await draft(school);
    const prompt = { details: { next_step: 'invite_and_name_approver' } };
    await expect(publish(school, record.id, STAFF)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.SELF',
      response: prompt,
    });
    await expect(publish(school, record.id, UNNAMED)).rejects.toMatchObject({
      code: 'LOCALE.APPROVER.NOT_NAMED',
      response: prompt,
    });
    expect(await held(school, record.subject_ref)).toBe(false);
    // A named approver who drafted it is still refused.
    const own = await service().draft(actor(school, FIRST), draftDto(school));
    await expect(publish(school, own.id, FIRST)).rejects.toMatchObject(
      refused('LOCALE.APPROVER.SELF'),
    );
  });

  it('[AC2] nobody drafts, publishes or lifts a hold about themselves', async () => {
    const school = await seedSchool();
    const self = refused('LOCALE.HOLD.SELF_SUBJECT');
    await expect(draft(school, { subject_ref: STAFF })).rejects.toMatchObject(
      self,
    );
    const about = await draft(school, { subject_ref: FIRST });
    await expect(publish(school, about.id, FIRST)).rejects.toMatchObject(self);
    const mine = await place(school, { subject_ref: SECOND });
    await expect(lift(school, mine.id, SECOND)).rejects.toMatchObject(self);
  });

  it('[AC2] superseding releases the old hold, needs a different person and the same subject', async () => {
    const school = await seedSchool();
    const hold = await place(school);
    await expect(
      draft(school, { supersedes_hold_id: hold.id }),
    ).rejects.toMatchObject(refused('LOCALE.LIFECYCLE.STALE_BASE'));
    const next = {
      subject_ref: hold.subject_ref,
      supersedes_hold_id: hold.id,
      ground: 'corrected ground',
    };
    const correction = await draft(school, next);
    await expect(publish(school, correction.id, FIRST)).rejects.toMatchObject(
      refused('LOCALE.HOLD.LIFT_BY_PLACER'),
    );
    const replacement = await publish(school, correction.id, SECOND);
    const active = await activeHold(db(), school, hold.subject_ref, new Date());
    expect(active).toMatchObject({
      id: replacement.id,
      ground: 'corrected ground',
    });
    await expect(publish(school, correction.id, SECOND)).rejects.toMatchObject(
      refused('LOCALE.LIFECYCLE.ALREADY_PUBLISHED'),
    );
    await expect(draft(school, next)).resolves.toBeDefined();
    const stale = await draft(school, next);
    await expect(publish(school, stale.id, SECOND)).rejects.toMatchObject(
      refused('LOCALE.LIFECYCLE.STALE_BASE'),
    );
  });

  it('[AC3] a draft holds nothing; an expired hold is not in force', async () => {
    const school = await seedSchool();
    const record = await draft(school);
    expect(await held(school, record.subject_ref)).toBe(false);
    await expect(
      place(school, { expires_at: '2020-01-01T00:00:00.000Z' }),
    ).rejects.toMatchObject(refused('LOCALE.HOLD.NOT_ACTIVE'));
    const hold = await place(school, {
      expires_at: '2999-01-01T00:00:00.000Z',
    });
    expect(await held(school, hold.subject_ref)).toBe(true);
    expect(
      await activeHold(
        db(),
        school,
        hold.subject_ref,
        new Date('3000-01-01T00:00:00.000Z'),
      ),
    ).toBeNull();
  });

  it('[AC3] an erasure step refuses to destroy a held copy and runs once the hold is lifted', async () => {
    const school = await seedSchool();
    const hold = await place(school);
    const run = jest.fn().mockResolvedValue({ outcome: 'completed' });
    const written: Record<string, unknown>[] = [];
    const tx = await prismaStub({
      privacy_legal_holds: db().privacy_legal_holds,
      privacy_erasure_work_items: {
        updateMany: ({ data }: { data: Record<string, unknown> }) => {
          written.push(data);
          return Promise.resolve({ count: 1 });
        },
      },
      audit_logs: {},
    });
    const item: Parameters<typeof executeItem>[2] = {
      id: randomUUID(),
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      case_id: randomUUID(),
      plan_id: randomUUID(),
      copy_kind: 'file',
      copy_ref: 'synthetic-copy',
      state: 'pending',
      hold_id: null,
      exception_ground: null,
      failure_class: null,
      attempts: 0,
      updated_at: new Date(),
    };
    const scope = { ...school, actorId: STAFF };
    const step = () =>
      executeItem(tx, scope, item, hold.subject_ref, run, async () => {});
    await step();
    expect(run).not.toHaveBeenCalled();
    expect(written[0]).toMatchObject({
      state: 'lawfully_excepted',
      hold_id: hold.id,
    });
    await lift(school, hold.id);
    await step();
    expect(run).toHaveBeenCalledTimes(1);
    expect(written[1]).toMatchObject({ state: 'completed' });
  });

  it('[AC4] a sibling school and another tenant read nothing and write nothing', async () => {
    const home = await seedSchool();
    const sibling = await seedSchool(home.tenantId);
    const foreign = await seedSchool();
    const record = await draft(home);
    const hold = await place(home);
    // A forged pair: another tenant naming this school.
    const forged = {
      tenantId: foreign.tenantId,
      organizationId: home.organizationId,
    };
    for (const other of [sibling, foreign, forged]) {
      const missing = { status: 404 };
      await expect(publish(other, record.id)).rejects.toMatchObject(missing);
      await expect(lift(other, hold.id)).rejects.toMatchObject(missing);
      await expect(
        draft(other, {
          subject_ref: hold.subject_ref,
          supersedes_hold_id: hold.id,
        }),
      ).rejects.toMatchObject(refused('LOCALE.LIFECYCLE.STALE_BASE'));
      const query = { organization_id: other.organizationId, limit: 100 };
      const holds = await service().list(actor(other, STAFF), query);
      const drafts = await service().listDrafts(actor(other, STAFF), query);
      expect(holds.data.map((h) => h.id)).not.toContain(hold.id);
      expect(drafts.data.map((d) => d.id)).not.toContain(record.id);
      expect(await held(other, hold.subject_ref)).toBe(false);
    }
    expect(await held(home, hold.subject_ref)).toBe(true);
    // A school outside the actor's capability scope is not found.
    await expect(
      service().draft(actor(sibling, STAFF), draftDto(home)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      service().list(actor(sibling, STAFF), {
        organization_id: home.organizationId,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('[AC5] a replayed write is applied once and lists paginate', async () => {
    const school = await seedSchool();
    const dto = draftDto(school);
    const first = await service().draft(actor(school, STAFF), dto);
    await expect(service().draft(actor(school, STAFF), dto)).resolves.toEqual(
      first,
    );
    await draft(school);
    const query = { organization_id: school.organizationId, limit: 1 };
    const page = await service().listDrafts(actor(school, STAFF), query);
    expect(page.meta.complete).toBe(false);
    const rest = await service().listDrafts(actor(school, STAFF), {
      ...query,
      after: page.meta.nextCursor as string,
    });
    expect(rest.data).toHaveLength(1);
    const once = { intent_id: intent() };
    const approve = () =>
      service().publish(
        actor(school, FIRST),
        first.id,
        school.organizationId,
        once,
      );
    const hold = await approve();
    await expect(approve()).resolves.toEqual(hold);
    const holds = await service().list(actor(school, STAFF), {
      organization_id: school.organizationId,
    });
    expect(holds.data).toHaveLength(1);
  });
}
