import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  auditAppealEvent,
  createRestorationWithRemedies,
  loadRestorationRemedies,
  loadScopedAppeal,
  loadScopedStaff,
  openAppealInTransaction,
  toRemedyRecord,
  withRestorationRemedies,
} from './employment-appeal.helper';
import { appendAppealEvent } from './employment-appeal-history.helper';

jest.mock('./employment-appeal-history.helper', () => ({
  appendAppealEvent: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-1';
const scope = { tenantWide: true, organizationIds: [] } as never;
const staffRow = { id: 'staff-1', organization_id: 'org-1' };

function makeTx(): any {
  return {
    staff: { findFirst: jest.fn().mockResolvedValue(staffRow) },
    employment_appeals: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    employment_transitions: { findFirst: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    employment_restorations: { create: jest.fn() },
    employment_restoration_remedies: {
      findMany: jest.fn().mockResolvedValue([]),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

const dto = {
  intent_id: 'idem-test-1',
  appealed_transition_id: 'tr-1',
} as never;

describe('employment-appeal.helper coverage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('loadScopedStaff predicates tenant and returns the visible row', async () => {
    const tx = makeTx();
    await expect(
      loadScopedStaff(tx, TENANT, scope, 'staff-1'),
    ).resolves.toEqual(staffRow);
    expect(tx.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'staff-1',
      tenant_id: TENANT,
      deleted_at: null,
    });
  });

  describe('loadScopedAppeal', () => {
    it('refuses an unknown appeal', async () => {
      const tx = makeTx();
      await expect(loadScopedAppeal(tx, 'ap-1', TENANT, scope)).rejects.toThrow(
        'Employment appeal not found',
      );
      expect(tx.staff.findFirst).not.toHaveBeenCalled();
    });

    it('refuses an appeal whose staff member is outside the actor scope', async () => {
      const tx = makeTx();
      tx.employment_appeals.findFirst.mockResolvedValue({
        id: 'ap-1',
        staff_id: 'staff-1',
      });
      tx.staff.findFirst.mockResolvedValue(null);
      await expect(loadScopedAppeal(tx, 'ap-1', TENANT, scope)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('returns an in-scope appeal', async () => {
      const tx = makeTx();
      const appeal = { id: 'ap-1', staff_id: 'staff-1' };
      tx.employment_appeals.findFirst.mockResolvedValue(appeal);
      await expect(loadScopedAppeal(tx, 'ap-1', TENANT, scope)).resolves.toBe(
        appeal,
      );
    });
  });

  it('auditAppealEvent writes a value-free audit row', async () => {
    const tx = makeTx();
    await auditAppealEvent(
      tx,
      TENANT,
      'actor-1',
      { staff_id: 'staff-1', organization_id: 'org-1' },
      'resolved',
      {
        outcome: 'upheld',
      },
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        user_id: 'actor-1',
        action: 'employment_appeal.resolved',
        resource_type: 'staff',
        resource_id: 'staff-1',
        school_id: 'org-1',
        changes: { outcome: 'upheld' },
        status: 'success',
      },
    });
  });

  describe('openAppealInTransaction', () => {
    const open = (tx: any, actor = 'actor-1') =>
      openAppealInTransaction(tx, 'staff-1', TENANT, scope, dto, actor);

    it('refuses an unknown staff member', async () => {
      const tx = makeTx();
      tx.staff.findFirst.mockResolvedValue(null);
      await expect(open(tx)).rejects.toThrow('Staff member not found');
    });

    it('replays the stored appeal for the same intent, staff and transition', async () => {
      const tx = makeTx();
      const stored = {
        id: 'ap-1',
        staff_id: 'staff-1',
        appealed_transition_id: 'tr-1',
      };
      tx.employment_appeals.findFirst.mockResolvedValue(stored);
      await expect(open(tx)).resolves.toBe(stored);
      expect(tx.employment_appeals.create).not.toHaveBeenCalled();
    });

    it('refuses an intent reused for a different appeal', async () => {
      const tx = makeTx();
      tx.employment_appeals.findFirst.mockResolvedValue({
        id: 'ap-1',
        staff_id: 'staff-1',
        appealed_transition_id: 'tr-other',
      });
      await expect(open(tx)).rejects.toThrow(ConflictException);
    });

    it('refuses an unknown transition', async () => {
      const tx = makeTx();
      tx.employment_transitions.findFirst.mockResolvedValue(null);
      await expect(open(tx)).rejects.toThrow('Employment transition not found');
    });

    it('refuses the deciding actor opening an appeal of their own decision', async () => {
      const tx = makeTx();
      tx.employment_transitions.findFirst.mockResolvedValue({
        id: 'tr-1',
        recorded_by: 'actor-1',
      });
      await expect(open(tx, 'actor-1')).rejects.toThrow(ForbiddenException);
      expect(tx.employment_appeals.create).not.toHaveBeenCalled();
    });

    it('creates the appeal, snapshots the decision and audits the opening', async () => {
      const tx = makeTx();
      tx.employment_transitions.findFirst.mockResolvedValue({
        id: 'tr-1',
        recorded_by: 'decider-1',
        transition_type: 'dismissal',
        effective_date: new Date('2026-10-05T00:00:00.000Z'),
        policy_version_id: 'pol-1',
      });
      const created = {
        id: 'ap-1',
        staff_id: 'staff-1',
        organization_id: 'org-1',
      };
      tx.employment_appeals.create.mockResolvedValue(created);

      await expect(open(tx)).resolves.toBe(created);

      expect(tx.employment_appeals.create.mock.calls[0][0].data).toMatchObject({
        decided_by: 'decider-1',
        opened_by: 'actor-1',
        intent_id: 'idem-test-1',
      });
      expect(appendAppealEvent).toHaveBeenCalledWith(
        tx,
        expect.objectContaining({
          kind: 'received',
          snapshot: {
            appealed_transition_id: 'tr-1',
            transition_type: 'dismissal',
            effective_date: '2026-10-05',
            policy_version_id: 'pol-1',
          },
        }),
      );
      expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
        'employment_appeal.opened',
      );
    });
  });

  describe('remedies', () => {
    const row = {
      id: 'rem-1',
      restoration_id: 'res-1',
      kind: 'access',
      status: 'pending',
      reason: null,
      reconciled_by: null,
      reconciled_at: null,
    };

    it('toRemedyRecord flags only access remedies as needing a separate grant', () => {
      expect(toRemedyRecord(row).requires_separate_grant).toBe(true);
      expect(toRemedyRecord({ ...row, kind: 'custody' })).toMatchObject({
        kind: 'custody',
        requires_separate_grant: false,
      });
    });

    it('loadRestorationRemedies is scoped and bounded by the remedy kinds', async () => {
      const tx = makeTx();
      tx.employment_restoration_remedies.findMany.mockResolvedValue([row]);
      const out = await loadRestorationRemedies(tx, TENANT, {
        id: 'res-1',
        organization_id: 'org-1',
      });
      expect(out).toHaveLength(1);
      const args = tx.employment_restoration_remedies.findMany.mock.calls[0][0];
      expect(args.where).toEqual({
        tenant_id: TENANT,
        organization_id: 'org-1',
        restoration_id: 'res-1',
      });
      expect(args.take).toBe(4);
    });

    it('withRestorationRemedies attaches the remedies to the restoration', async () => {
      const tx = makeTx();
      tx.employment_restoration_remedies.findMany.mockResolvedValue([row]);
      const out = await withRestorationRemedies(tx, TENANT, {
        id: 'res-1',
        organization_id: 'org-1',
      });
      expect(out.id).toBe('res-1');
      expect(out.remedies[0].id).toBe('rem-1');
    });

    describe('createRestorationWithRemedies', () => {
      const args = {
        tenantId: TENANT,
        appeal: { id: 'ap-1', staff_id: 'staff-1', organization_id: 'org-1' },
        intentId: 'idem-test-1',
        actorUserId: 'actor-1',
      };

      it('refuses an empty remedy list', async () => {
        const tx = makeTx();
        await expect(
          createRestorationWithRemedies(tx, { ...args, remedies: [] }),
        ).rejects.toThrow('Name at least one restoration remedy');
        expect(tx.employment_restorations.create).not.toHaveBeenCalled();
      });

      it('creates one pending remedy per distinct kind in canonical order', async () => {
        const tx = makeTx();
        tx.employment_restorations.create.mockResolvedValue({
          id: 'res-1',
          organization_id: 'org-1',
        });
        const out = await createRestorationWithRemedies(tx, {
          ...args,
          remedies: ['access', 'employment', 'access'],
        });
        expect(
          tx.employment_restoration_remedies.createMany.mock.calls[0][0].data,
        ).toEqual([
          {
            tenant_id: TENANT,
            organization_id: 'org-1',
            restoration_id: 'res-1',
            kind: 'employment',
          },
          {
            tenant_id: TENANT,
            organization_id: 'org-1',
            restoration_id: 'res-1',
            kind: 'access',
          },
        ]);
        expect(out.id).toBe('res-1');
        expect(
          tx.employment_restorations.create.mock.calls[0][0].data.restored_by,
        ).toBe('actor-1');
      });
    });
  });
});
