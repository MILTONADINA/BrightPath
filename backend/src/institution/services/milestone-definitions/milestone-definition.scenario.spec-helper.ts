/**
 * TEST support: the milestone definition scenarios of feature-62 SR-001..007,
 * run on the in-memory fake (unit spec) and on the migrated database. Every
 * name, age and domain here is synthetic test data.
 */
import {
  Drafters,
  NamedApprovers,
  W,
  actor,
  approver,
  drafter,
  uuid,
} from '../../../departments/school-records/school-record-world.spec-helper';
import type { PrismaService } from '../../../prisma/prisma.service';
import { PortalCompatService } from '../portal-compat.service';
import { PrePrimaryMilestonesService } from '../pre-primary-milestones.service';
import { MilestoneDefinitionService } from './milestone-definition.service';

let intent = 100;
const next = () => uuid(7000 + intent++);

export function milestoneDefinitionScenarios(db: () => PrismaService) {
  const family = 'developmental_milestone' as const;
  const approvers = new NamedApprovers()
    .name(W.schoolA, family, W.approverUser)
    .name(W.schoolA, family, W.drafterUser)
    .name(W.schoolB, family, W.approverUser);
  const drafters = new Drafters({
    [`${W.tenant}|${W.drafterUser}`]: [W.schoolA],
    [`${W.tenant}|${W.drafterBUser}`]: [W.schoolB],
  });
  const service = () =>
    new MilestoneDefinitionService(db(), approvers, drafters);
  const input = (over: Record<string, unknown> = {}) => ({
    school_id: W.schoolA,
    intent_id: next(),
    effective_from: '2026-01-01T00:00:00.000Z',
    reason: 'School curriculum review',
    domain: 'synthetic',
    milestone_name: 'First wording',
    age_range_months_min: 30,
    age_range_months_max: 40,
    indicators: ['synthetic indicator'],
    ...over,
  });
  const publish = (id: string, who = approver, school: string = W.schoolA) =>
    service().publish(who, id, { school_id: school, intent_id: next() });
  const reader = () => new PrePrimaryMilestonesService(db());
  const listed = async (domain?: string) =>
    (await reader().getMilestones(W.drafterUser, domain)).map(
      (m) => m.milestone_name,
    );
  const record = (milestone_id: string, student_id: string = W.studentA) =>
    reader().recordMilestoneProgress(W.drafterUser, {
      student_id,
      milestone_id,
      status: 'in_progress',
      observed_date: '2026-03-01',
    });
  const refusal = (code: string) => ({
    response: { code: `SCHOOL_RECORD.${code}` },
  });
  let key = '';

  it('SR-AC3 shows only what existed before while the definition is a draft', async () => {
    const draft = await service().draft(drafter, input());
    key = draft.record_key;
    expect(await listed()).toEqual(['Existing definition']);
    await expect(record(key)).rejects.toThrow('Milestone not found');
  });

  it('SR-AC2 SR-AC3 publishes a definition that progress can be recorded against', async () => {
    const [draft] = (
      await service().list(drafter, { school_id: W.schoolA })
    ).data.filter((v) => v.record_key === key);
    await publish(draft.id);
    expect(
      await db().developmental_milestones.findFirst({
        where: { id: key, tenant_id: W.tenant },
      }),
    ).toMatchObject({ organization_id: W.schoolA });
    expect(await listed()).toEqual(['Existing definition', 'First wording']);
    expect(await listed('synthetic')).toEqual(['First wording']);
    await expect(record(key)).resolves.toMatchObject({ milestone_id: key });
  });

  it('SR-AC3 SR-AC2 supersedes: readers take the version in force, never a draft or a future one', async () => {
    const second = await service().draft(
      drafter,
      input({
        milestone_id: key,
        milestone_name: 'Second wording',
        domain: 'renamed',
      }),
    );
    await publish(second.id);
    await service().draft(
      drafter,
      input({ milestone_id: key, milestone_name: 'Unpublished wording' }),
    );
    const future = await service().draft(
      drafter,
      input({
        milestone_id: key,
        milestone_name: 'Wording from 2099',
        effective_from: '2099-01-01T00:00:00.000Z',
      }),
    );
    await publish(future.id);

    expect(await listed()).toEqual(['Existing definition', 'Second wording']);
    expect(await listed('synthetic')).toEqual([]);
    expect(await listed('renamed')).toEqual(['Second wording']);
    const [progress] = await reader().getMilestoneProgress(
      W.drafterUser,
      W.studentA,
    );
    expect(progress.developmental_milestones).toMatchObject({
      milestone_name: 'Second wording',
      domain: 'renamed',
    });
  });

  it('SR-AC2 refuses the drafter and an unnamed person as publisher', async () => {
    const draft = await service().draft(drafter, input());
    await expect(publish(draft.id, drafter)).rejects.toMatchObject(
      refusal('SELF_PUBLISH'),
    );
    await expect(publish(draft.id, actor(uuid(99)))).rejects.toMatchObject(
      refusal('APPROVER_NOT_NAMED'),
    );
  });

  it('SR-AC2 keeps an existing definition as it is and refuses an unknown one', async () => {
    await expect(
      service().draft(drafter, input({ milestone_id: W.milestoneLegacy })),
    ).rejects.toMatchObject(refusal('EXISTING_ROW_UNRECONCILED'));
    await expect(
      service().draft(drafter, input({ milestone_id: uuid(96) })),
    ).rejects.toMatchObject(refusal('NOT_FOUND'));
    await expect(
      service().draft(drafter, input({ age_range_months_max: 1 })),
    ).rejects.toThrow('age_range_months_min');
  });

  it('SR-AC4 another school or tenant reads and writes nothing', async () => {
    await expect(
      service().draft(actor(W.drafterBUser), {
        ...input({ milestone_id: key }),
        school_id: W.schoolB,
      }),
    ).rejects.toMatchObject(refusal('NOT_FOUND'));
    const atB = await service().draft(actor(W.drafterBUser), {
      ...input({ milestone_name: 'School B wording' }),
      school_id: W.schoolB,
    });
    await expect(publish(atB.id)).rejects.toMatchObject(refusal('NOT_FOUND'));
    await publish(atB.id, approver, W.schoolB);
    expect(await listed()).toEqual(['Existing definition', 'Second wording']);
    await expect(record(atB.record_key)).rejects.toThrow('Milestone not found');
  });

  const existingRow = () =>
    db().developmental_milestones.findFirst({
      where: { id: W.milestoneLegacy, tenant_id: W.tenant },
    });

  it('SR-AC8 an intent id equal to an existing row id cannot take that row', async () => {
    const before = await existingRow();
    await expect(
      service().draft(drafter, input({ intent_id: W.milestoneLegacy })),
    ).rejects.toMatchObject(refusal('EXISTING_ROW_UNRECONCILED'));
    expect(await existingRow()).toEqual(before);
  });

  it('SR-AC7 the upper-case form of a governed id is refused like the lower-case form', async () => {
    const draft = await service().draft(actor(W.drafterBUser), {
      ...input({ milestone_name: 'School B only' }),
      school_id: W.schoolB,
    });
    await publish(draft.id, approver, W.schoolB);
    for (const id of [draft.record_key, draft.record_key.toUpperCase()]) {
      await expect(record(id)).rejects.toThrow('Milestone not found');
    }
  });

  it('SR-AC3 a retired definition leaves the list, takes no progress and keeps its history', async () => {
    const retire = await service().draft(
      drafter,
      input({
        milestone_id: key,
        milestone_name: 'Retired wording',
        ends: true,
      }),
    );
    // Drafted after the 2099 version, so it supersedes it and is in force now.
    await publish(retire.id);
    expect(await listed()).toEqual(['Existing definition']);
    await expect(record(key)).rejects.toThrow('Milestone not found');
    await expect(
      new PortalCompatService(db()).recordMilestoneProgress(
        W.drafterUser,
        W.studentA,
        { milestoneId: key, status: 'achieved' },
      ),
    ).rejects.toThrow('Milestone not found');
    const [progress] = await reader().getMilestoneProgress(
      W.drafterUser,
      W.studentA,
    );
    expect(progress.developmental_milestones).toMatchObject({
      milestone_name: 'Retired wording',
      is_active: false,
    });
  });

  // Last: it leaves an unversioned row behind, which every list then shows.
  it('SR-AC8 the server derives a new key and the first publication never adopts a row', async () => {
    const body = input({ milestone_name: 'Derived key' });
    const draft = await service().draft(drafter, body);
    expect(draft.record_key).not.toBe(body.intent_id);
    await db().developmental_milestones.create({
      data: {
        id: draft.record_key,
        tenant_id: W.tenant,
        domain: 'existing',
        milestone_name: 'Arrived meanwhile',
        age_range_months_min: 1,
        age_range_months_max: 2,
      },
    });
    await expect(publish(draft.id)).rejects.toMatchObject(
      refusal('EXISTING_ROW_UNRECONCILED'),
    );
    // No publication, so the row is not governed and reads as before.
    expect((await listed('existing')).sort()).toEqual([
      'Arrived meanwhile',
      'Existing definition',
    ]);
  });
}
