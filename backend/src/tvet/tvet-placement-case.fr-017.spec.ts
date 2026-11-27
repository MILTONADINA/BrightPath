import { readFileSync } from 'fs';
import { join } from 'path';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementCaseRouteDto } from './dto/placement-case.dto';
import { assertEntryAttestable } from './tvet-logbook-hold.helper';
import { assertPlacementActivityOpen } from './tvet-placement-case-activity.helper';
import { PLACEMENT_CASES } from './tvet-placement-case-catalogue';
import { routePlacementCase } from './tvet-placement-case-route.helper';
import {
  ACTOR,
  CASE,
  grantAll,
  harness,
  open,
  PLACEMENT,
  run,
  TENANT,
} from './tvet-placement-case.spec-helper';

/**
 * feature-92 FR-017 (BP-BLUEPRINT-0624-001): every case defines its result or
 * denial, signal, containment and recovery; unsafe activity is stopped and
 * routed by a human under current authority; no elapsed interval or external
 * claim creates completion.
 */
const OUTCOME = '66666666-6666-4666-8666-666666666666';
const route = (
  h: ReturnType<typeof harness>,
  input: Partial<PlacementCaseRouteDto>,
) =>
  routePlacementCase(h.prisma, h.audit, grantAll, {
    caseId: CASE,
    tenantId: TENANT,
    actorId: ACTOR,
    input: {
      intent_id: 'route-01',
      base_case_version: 1,
      route: 'review',
      reason: 'Human decision',
      ...input,
    },
  });

describe('feature-92 FR-017 placement case recovery', () => {
  it('every catalogue case states a result, a signal, a containment and human routes', () => {
    for (const c of PLACEMENT_CASES) {
      expect(c.authoritative.length).toBeGreaterThan(0);
      expect(c.signal.length).toBeGreaterThan(0);
      expect(c.containment.length).toBeGreaterThan(0);
      expect(c.recoveryRoutes.length).toBeGreaterThan(0);
    }
    const unsafe = PLACEMENT_CASES.find((c) => c.kind === 'unsafe_placement')!;
    expect([...unsafe.recoveryRoutes].sort()).toEqual([
      'emergency',
      'explicit_incomplete',
      'review',
      'transfer',
    ]);
  });

  it('an unsafe placement suspends the running placement in the same transaction, with audit', async () => {
    const h = harness('ongoing');
    const row = await run(h, open({ kind: 'unsafe_placement' }));
    expect(row).toMatchObject({ suspended_placement: true, state: 'open' });
    expect(h.tx.industry_attachments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: 'ongoing',
          placement_version: 3,
          tenant_id: TENANT,
        }),
        data: expect.objectContaining({ status: 'suspended' }),
      }),
    );
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'industry_attachment',
        changes: expect.objectContaining({ transition: 'suspend' }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('after suspension new attestations and new activity are refused', async () => {
    const h = harness('ongoing');
    await run(h, open({ kind: 'unsafe_placement' }));
    const prisma = {
      attachment_logbooks: { count: jest.fn(async () => 0) },
      placement_log_disputes: { findMany: jest.fn(async () => []) },
    } as unknown as PrismaService;
    await expect(
      assertEntryAttestable(prisma, {
        tenantId: TENANT,
        logbookId: 'entry-1',
        entryVersion: 1,
        placementStatus: h.placement.status,
        operation: 'placement.attest',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_SITE_SUSPENDED });
    await expect(
      assertPlacementActivityOpen(h.prisma, {
        tenantId: TENANT,
        placementId: PLACEMENT,
        operation: 'placement.log_entry.create',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_SITE_SUSPENDED });
  });

  it('an unsafe case cannot be closed by a review; emergency and transfer leave it routed', async () => {
    const h = harness('ongoing');
    await run(h, open({ kind: 'unsafe_placement' }));
    await expect(
      route(h, { route: 'review', close: true }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    });
    const r = await route(h, { route: 'emergency' });
    expect(r).toMatchObject({ closes_case: false });
    expect(h.cases[0].state).toBe('routed');
    expect(h.placement.status).toBe('suspended');
  });

  it('early termination routes only to an incomplete or terminated outcome, never completion', async () => {
    const h = harness('ongoing');
    await run(h, open({ kind: 'early_termination' }));
    (h.prisma.placement_outcomes.findFirst as jest.Mock).mockResolvedValueOnce({
      outcome_kind: 'completed',
    });
    await expect(
      route(h, { route: 'explicit_incomplete', outcome_id: OUTCOME }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    });
    const r = await route(h, {
      intent_id: 'route-02',
      route: 'explicit_incomplete',
      outcome_id: OUTCOME,
    });
    expect(r).toMatchObject({
      route: 'explicit_incomplete',
      closes_case: true,
      outcome_id: OUTCOME,
    });
    expect(h.cases[0].state).toBe('closed');
  });

  it('a route on a stale case version is refused', async () => {
    const h = harness('ongoing');
    await run(h, open());
    await expect(route(h, { base_case_version: 9 })).rejects.toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });
  });

  it('no case file reads the clock as a rule or carries an interval, deadline or completion write', () => {
    const files = [
      'tvet-placement-case-catalogue.ts',
      'tvet-placement-case-open.helper.ts',
      'tvet-placement-case-route.helper.ts',
      'tvet-placement-case-scope.helper.ts',
      'tvet-placement-case-activity.helper.ts',
      'tvet-placement-case.service.ts',
    ];
    for (const f of files) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      expect(src).not.toMatch(
        /Date\.now|setTimeout|setInterval|deadline_at|grace_|expires_at/,
      );
      expect(src).not.toMatch(/status:\s*'completed'/);
    }
  });

  it('BP-BLUEPRINT-0624-001 FR-017 each case defines result, signal, containment and recovery; unsafe activity stops and is routed by a human; nothing creates completion', async () => {
    for (const c of PLACEMENT_CASES) {
      expect(c.authoritative.length).toBeGreaterThan(0);
      expect(c.signal.length).toBeGreaterThan(0);
      expect(c.containment.length).toBeGreaterThan(0);
      expect(c.recoveryRoutes.length).toBeGreaterThan(0);
      expect(c.recoveryRoutes as readonly string[]).not.toContain('completed');
    }
    // Unsafe activity is stopped: suspended, and attestations/activity refused.
    const h = harness('ongoing');
    await run(h, open({ kind: 'unsafe_placement' }));
    expect(h.placement.status).toBe('suspended');
    await expect(
      assertPlacementActivityOpen(h.prisma, {
        tenantId: TENANT,
        placementId: PLACEMENT,
        operation: 'placement.log_entry.create',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_SITE_SUSPENDED });
    // A review cannot close it; a human routes it to emergency and it stays routed.
    await expect(
      route(h, { route: 'review', close: true }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    });
    expect(
      await route(h, { intent_id: 'route-em', route: 'emergency' }),
    ).toMatchObject({ closes_case: false });
    expect(h.cases[0].state).toBe('routed');
    expect(h.placement.status).toBe('suspended');

    // Early exit routes only to an explicit incomplete outcome, never completion.
    const e = harness('ongoing');
    await run(e, open({ kind: 'early_termination' }));
    (e.prisma.placement_outcomes.findFirst as jest.Mock).mockResolvedValueOnce({
      outcome_kind: 'completed',
    });
    await expect(
      route(e, { route: 'explicit_incomplete', outcome_id: OUTCOME }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    });
    expect(e.cases[0].state).not.toBe('closed');
    expect(
      await route(e, {
        intent_id: 'route-inc',
        route: 'explicit_incomplete',
        outcome_id: OUTCOME,
      }),
    ).toMatchObject({ route: 'explicit_incomplete', closes_case: true });

    // No elapsed-interval or clock rule exists in the case sources.
    for (const f of [
      'tvet-placement-case-catalogue.ts',
      'tvet-placement-case-open.helper.ts',
      'tvet-placement-case-route.helper.ts',
    ]) {
      const src = readFileSync(join(__dirname, f), 'utf8');
      expect(src).not.toMatch(
        /Date\.now|setTimeout|setInterval|deadline_at|grace_|expires_at/,
      );
      expect(src).not.toMatch(/status:\s*'completed'/);
    }
  });
});
