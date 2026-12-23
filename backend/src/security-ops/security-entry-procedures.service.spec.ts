import {
  GovernedFakeDb,
  refusalOf,
} from '../common/security-content/governed-fake-db.spec-helper';
import type { SchoolApproverPort } from '../common/security-content/governed-record.helper';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import type { SecurityCapabilityGrantSource } from './security-operations-capability.guard';
import {
  OTHER_TENANT,
  SCHOOL_A,
  SCHOOL_B,
  TENANT,
  actorOf,
} from './security-ops-fake-db.spec-helper';
import { latestVisitorProcedure } from './security-visitor-entries.helper';

const DRAFTER = actorOf('drafter');
const APPROVER = actorOf('approver');
const intent = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const content = (n: number, overrides: object = {}) => ({
  intent_id: intent(n),
  reason: 'gate review',
  required_fields: ['phone' as const],
  retention_class: 'visitor-standard',
  day_boundary_minutes: 0,
  ...overrides,
});

function build(named: string[] = ['approver', 'drafter']) {
  const db = new GovernedFakeDb();
  const approvers: SchoolApproverPort = {
    isNamedApprover: jest.fn((_school, family, person) =>
      Promise.resolve(
        family === 'security.entry_procedure' && named.includes(person),
      ),
    ),
  };
  const grants: SecurityCapabilityGrantSource = {
    grantedCapabilities: (_tenant, user) =>
      Promise.resolve(
        user === 'drafter' ? ['security.visitor.record' as const] : [],
      ),
  };
  const service = new SecurityEntryProceduresService(
    db.client,
    new SecurityGovernanceAccess(approvers, grants),
  );
  const publish = async (n: number, overrides: object = {}) => {
    const draft = await service.draft(DRAFTER, content(n, overrides));
    return service.publish(APPROVER, draft.id, {
      intent_id: intent(n + 500),
      reason: 'approved',
    });
  };
  return { db, service, publish };
}

describe('feature 33 FR-016/FR-017 visitor entry procedure lifecycle', () => {
  it('AC5 refuses a publication intent another school of the tenant used (F13)', async () => {
    const { db, service, publish } = build();
    await publish(1);
    const theirs = await service.draft(
      actorOf('drafter', SCHOOL_B),
      content(2),
    );
    expect(
      await refusalOf(
        service.publish(actorOf('approver', SCHOOL_B), theirs.id, {
          intent_id: intent(501),
          reason: 'approved',
        }),
      ),
    ).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
    expect(db.rows('security_entry_procedures')).toHaveLength(1);
  });

  it('AC4 a page cursor from another school is unknown (F9)', async () => {
    const { db, service, publish } = build();
    await publish(1);
    const theirs = actorOf('drafter', SCHOOL_B, TENANT);
    const [draft] = db.rows('security_entry_procedure_drafts');
    const [version] = db.rows('security_entry_procedures');
    for (const work of [
      () => service.listDrafts(theirs, { cursor: draft.id as string }),
      () => service.listVersions(theirs, { cursor: version.id as string }),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.VERSION.INVALID',
      });
    }
  });

  it('AC2 drafts, publishes and supersedes; the reader takes each published version', async () => {
    const { db, service, publish } = build();
    const first = await publish(1);
    expect(first.version).toBe(1);
    expect(await latestVisitorProcedure(db.client, DRAFTER)).toMatchObject({
      version: 1,
      requiredFields: ['phone'],
    });
    const second = await publish(2, { required_fields: [] });
    expect(second.version).toBe(2);
    expect(await latestVisitorProcedure(db.client, DRAFTER)).toMatchObject({
      version: 2,
      requiredFields: [],
    });
    const versions = await service.listVersions(DRAFTER, {});
    expect(versions.data.map((v) => v.version)).toEqual([2, 1]);
    expect(db.rows('audit_logs')).toHaveLength(4);
  });

  it('AC3 a draft is never in force and none published reads as not available', async () => {
    const { service, publish } = build();
    expect(await service.inForce(DRAFTER)).toEqual({
      available: false,
      procedure: null,
    });
    await publish(1);
    await service.draft(DRAFTER, content(2, { day_boundary_minutes: 90 }));
    expect(await service.inForce(DRAFTER)).toMatchObject({
      available: true,
      procedure: { version: 1, dayBoundaryMinutes: 0 },
    });
  });

  it('AC2 refuses the drafter as publisher even when named, with the invite prompt', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    expect(
      await refusalOf(
        service.publish(DRAFTER, draft.id, {
          intent_id: intent(2),
          reason: 'self',
        }),
      ),
    ).toEqual({
      code: 'SECURITY.VERSION.SELF_APPROVAL',
      status: 403,
      details: {
        family: 'security.entry_procedure',
        next_step: 'INVITE_AND_NAME_APPROVER',
      },
    });
    expect(db.rows('security_entry_procedures')).toHaveLength(0);
  });

  it('AC2 refuses a person nobody named', async () => {
    const { db, service } = build([]);
    const draft = await service.draft(DRAFTER, content(1));
    expect(
      await refusalOf(
        service.publish(APPROVER, draft.id, {
          intent_id: intent(2),
          reason: 'approved',
        }),
      ),
    ).toMatchObject({
      code: 'SECURITY.VERSION.APPROVER_REQUIRED',
      status: 403,
    });
    expect(db.rows('security_entry_procedures')).toHaveLength(0);
  });

  it('AC2 refuses a draft without the capability and reads for a stranger', async () => {
    const { db, service } = build([]);
    for (const work of [
      () => service.draft(APPROVER, content(1)),
      () => service.listDrafts(APPROVER, {}),
      () => service.listVersions(APPROVER, {}),
      () => service.inForce(APPROVER),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.CAPABILITY.REQUIRED',
        status: 403,
      });
    }
    expect(db.rows('security_entry_procedure_drafts')).toHaveLength(0);
  });

  it('lets a named approver without the capability read what they publish', async () => {
    const { service } = build();
    await service.draft(DRAFTER, content(1));
    expect((await service.listDrafts(APPROVER, {})).data).toHaveLength(1);
  });

  it('refuses a stale draft, a second publication and an unknown draft', async () => {
    const { service } = build();
    const older = await service.draft(DRAFTER, content(1));
    const newer = await service.draft(DRAFTER, content(2));
    await service.publish(APPROVER, newer.id, {
      intent_id: intent(3),
      reason: 'approved',
    });
    const again = (n: number, id: string) =>
      refusalOf(
        service.publish(APPROVER, id, {
          intent_id: intent(n),
          reason: 'approved',
        }),
      );
    expect(await again(4, older.id)).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
      status: 409,
    });
    expect(await again(5, newer.id)).toMatchObject({
      code: 'SECURITY.VERSION.ALREADY_PUBLISHED',
      status: 409,
    });
    expect(await again(6, intent(999))).toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
      status: 404,
    });
  });

  it('AC5 applies a replayed draft and publication once and refuses a reused intent', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    expect((await service.draft(DRAFTER, content(1))).id).toBe(draft.id);
    const body = { intent_id: intent(2), reason: 'approved' };
    const first = await service.publish(APPROVER, draft.id, body);
    expect(await service.publish(APPROVER, draft.id, body)).toEqual(first);
    expect(db.rows('security_entry_procedures')).toHaveLength(1);
    expect(
      await refusalOf(
        service.draft(DRAFTER, content(1, { day_boundary_minutes: 5 })),
      ),
    ).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      status: 409,
    });
    expect(
      await refusalOf(
        service.publish(APPROVER, draft.id, { ...body, reason: 'other' }),
      ),
    ).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' });
  });

  it('AC4 another school or tenant reads nothing and publishes nothing', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    await service.publish(APPROVER, draft.id, {
      intent_id: intent(2),
      reason: 'approved',
    });
    const pending = await service.draft(DRAFTER, content(3));
    for (const [school, tenant] of [
      [SCHOOL_B, TENANT],
      [SCHOOL_A, OTHER_TENANT],
    ]) {
      const other = actorOf('approver', school, tenant);
      expect((await service.listDrafts(other, {})).data).toEqual([]);
      expect((await service.listVersions(other, {})).data).toEqual([]);
      expect((await service.inForce(other)).available).toBe(false);
      expect(
        await refusalOf(
          service.publish(other, pending.id, {
            intent_id: intent(4),
            reason: 'approved',
          }),
        ),
      ).toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
      // The other scope starts its own numbering and sees none of this one.
      const theirs = await service.draft(
        actorOf('drafter', school, tenant),
        content(school === SCHOOL_B ? 10 : 11),
      );
      expect(theirs.base_version).toBe(0);
    }
    expect(db.rows('security_entry_procedures')).toHaveLength(1);
    for (const call of db.calls.filter((c) => c.op !== 'create')) {
      expect(call.args.where).toHaveProperty('tenant_id');
    }
  });

  it('paginates drafts and versions and refuses an unknown cursor', async () => {
    const { service, publish } = build();
    for (const n of [1, 2, 3]) await publish(n);
    for (const list of ['listDrafts', 'listVersions'] as const) {
      const head = await service[list](DRAFTER, { limit: 2 });
      expect(head.data).toHaveLength(2);
      expect(head.has_more).toBe(true);
      const tail = await service[list](DRAFTER, {
        limit: 2,
        cursor: head.next_cursor ?? undefined,
      });
      expect(tail.data).toHaveLength(1);
      expect(tail).toMatchObject({ has_more: false, next_cursor: null });
      expect(
        await refusalOf(service[list](DRAFTER, { cursor: intent(999) })),
      ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
    }
    expect((await service.listDrafts(DRAFTER, {})).data[2].published).toBe(
      true,
    );
  });

  it('answers a publication that loses the version race as stale', async () => {
    const { db, service } = build();
    const draft = await service.draft(DRAFTER, content(1));
    jest
      .spyOn(db.client as never as { $transaction(): never }, '$transaction')
      .mockImplementationOnce(() => {
        throw Object.assign(new Error('lost'), { code: 'P2002' });
      });
    expect(
      await refusalOf(
        service.publish(APPROVER, draft.id, {
          intent_id: intent(2),
          reason: 'approved',
        }),
      ),
    ).toMatchObject({ code: 'SECURITY.VERSION.STALE' });
  });
});
