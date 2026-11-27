import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { DenyAllPlacementGrantSource } from './tvet-placement-capability.guard';
import { routePlacementCase } from './tvet-placement-case-route.helper';
import { PLACEMENT_CASES } from './tvet-placement-case-catalogue';
import {
  ACTOR,
  CASE,
  grantAll,
  harness,
  open,
  run,
  TENANT,
} from './tvet-placement-case.spec-helper';

/**
 * feature-92 FR-015 (BP-BLUEPRINT-0623-001): each placement case has an
 * explicit state and a human recovery route; duplicate retries return the
 * same stored record, never a second one.
 */
describe('feature-92 FR-015 placement cases', () => {
  it('the catalogue defines every case kind with recovery routes and no completion route', () => {
    const kinds = PLACEMENT_CASES.map((c) => c.kind).sort();
    expect(kinds).toEqual([
      'changed_supervisor',
      'device_loss',
      'disputed_entry',
      'duplicate_sync',
      'early_termination',
      'employer_outage',
      'unsafe_placement',
    ]);
    for (const c of PLACEMENT_CASES) {
      expect(c.recoveryRoutes.length).toBeGreaterThan(0);
      expect(c.recoveryRoutes as readonly string[]).not.toContain('completed');
    }
  });

  it('records an employer outage as an open case without changing the placement', async () => {
    const h = harness();
    const row = await run(h, open());
    expect(row).toMatchObject({
      kind: 'employer_outage',
      state: 'open',
      suspended_placement: false,
    });
    expect(h.tx.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(h.placement.status).toBe('ongoing');
  });

  it('a retried intent returns the same stored case, never a second one', async () => {
    const h = harness();
    const first = await run(h, open());
    const second = await run(h, open());
    expect(second).toBe(first);
    expect(h.cases).toHaveLength(1);
  });

  it('the same intent with a different body is a conflict', async () => {
    const h = harness();
    await run(h, open());
    await expect(run(h, open({ reason: 'different' }))).rejects.toThrow(
      /different request/,
    );
  });

  it('device loss stores the declared count as a claim and the server-held count as evidence', async () => {
    const h = harness();
    const row = await run(
      h,
      open({ kind: 'device_loss', declared_unsynced_count: 3 }),
    );
    expect(row).toMatchObject({
      declared_unsynced_count: 3,
      synced_entry_count: 7,
    });
  });

  it('device loss without a declared count is refused', async () => {
    await expect(
      run(harness(), open({ kind: 'device_loss' })),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('disputed entry and changed supervisor need their subject', async () => {
    await expect(
      run(harness(), open({ kind: 'disputed_entry' })),
    ).rejects.toBeInstanceOf(BadRequestException);
    const row = await run(
      harness(),
      open({
        kind: 'changed_supervisor',
        subject_id: '55555555-5555-4555-8555-555555555555',
      }),
    );
    expect(row).toMatchObject({ kind: 'changed_supervisor' });
  });

  it('a stale base version is refused and writes nothing', async () => {
    const h = harness();
    await expect(run(h, open({ base_version: 2 }))).rejects.toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });
    expect(h.cases).toHaveLength(0);
  });

  it('a second live case of the same kind is refused', async () => {
    const h = harness();
    await run(h, open());
    await expect(
      run(h, open({ intent_id: 'intent-case-02' })),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CASE_ALREADY_OPEN,
    });
  });

  it('deny by default: no grant, no case', async () => {
    const h = harness();
    await expect(
      run(h, open(), new DenyAllPlacementGrantSource()),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED,
    });
    expect(h.cases).toHaveLength(0);
  });

  it('truthful loss closes a device-loss case; a route outside the catalogue is refused', async () => {
    const h = harness();
    await run(h, open({ kind: 'device_loss', declared_unsynced_count: 2 }));
    const bad = routePlacementCase(h.prisma, h.audit, grantAll, {
      caseId: CASE,
      tenantId: TENANT,
      actorId: ACTOR,
      input: {
        intent_id: 'r0',
        base_case_version: 1,
        route: 'transfer',
        reason: 'x',
      },
    });
    await expect(bad).rejects.toBeInstanceOf(DomainException);
    const route = await routePlacementCase(h.prisma, h.audit, grantAll, {
      caseId: CASE,
      tenantId: TENANT,
      actorId: ACTOR,
      input: {
        intent_id: 'r1',
        base_case_version: 1,
        route: 'truthful_loss',
        reason: 'Lost before sync',
      },
    });
    expect(route).toMatchObject({ route: 'truthful_loss', closes_case: true });
    expect(h.cases[0].state).toBe('closed');
  });

  it('BP-BLUEPRINT-0623-001 FR-015 every named case has its own state and recovery; duplicates return the same record and no route completes', async () => {
    // Each named case kind opens as its own explicit open state.
    const subject = '55555555-5555-4555-8555-555555555555';
    const patches = {
      employer_outage: {},
      changed_supervisor: { subject_id: subject },
      unsafe_placement: {},
      disputed_entry: { subject_id: subject },
      device_loss: { declared_unsynced_count: 2 },
      early_termination: {},
    } as const;
    for (const [kind, patch] of Object.entries(patches)) {
      const h = harness();
      const row = await run(h, open({ kind: kind as never, ...patch }));
      expect(row).toMatchObject({ kind, state: 'open' });
      const def = PLACEMENT_CASES.find((c) => c.kind === kind)!;
      expect(def.recoveryRoutes.length).toBeGreaterThan(0);
      expect(def.recoveryRoutes as readonly string[]).not.toContain(
        'completed',
      );
    }
    // Unsafe placement is contained: the placement is suspended.
    const unsafe = harness();
    await run(unsafe, open({ kind: 'unsafe_placement' }));
    expect(unsafe.placement.status).toBe('suspended');

    // Duplicate retry returns the same stored case; a changed body conflicts.
    const h = harness();
    const first = await run(h, open());
    expect(await run(h, open())).toBe(first);
    expect(h.cases).toHaveLength(1);
    await expect(run(h, open({ reason: 'different' }))).rejects.toThrow(
      /different request/,
    );

    // Truthful loss closes a device-loss case; a non-catalogue route is refused.
    const d = harness();
    await run(d, open({ kind: 'device_loss', declared_unsynced_count: 2 }));
    await expect(
      routePlacementCase(d.prisma, d.audit, grantAll, {
        caseId: CASE,
        tenantId: TENANT,
        actorId: ACTOR,
        input: {
          intent_id: 'r0',
          base_case_version: 1,
          route: 'transfer',
          reason: 'x',
        },
      }),
    ).rejects.toBeInstanceOf(DomainException);
    const loss = await routePlacementCase(d.prisma, d.audit, grantAll, {
      caseId: CASE,
      tenantId: TENANT,
      actorId: ACTOR,
      input: {
        intent_id: 'r1',
        base_case_version: 1,
        route: 'truthful_loss',
        reason: 'Lost before sync',
      },
    });
    expect(loss).toMatchObject({ route: 'truthful_loss', closes_case: true });
    expect(d.cases[0].state).toBe('closed');
  });
});
