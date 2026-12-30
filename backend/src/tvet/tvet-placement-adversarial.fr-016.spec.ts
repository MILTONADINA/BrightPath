import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementLogSyncEntryDto } from './dto/logbook-sync.dto';
import { PlacementOfflineBoundsSource } from './tvet-logbook-sync-bounds';
import { assertPlacementActivityOpen } from './tvet-placement-case-activity.helper';
import { PLACEMENT_CASES } from './tvet-placement-case-catalogue';
import {
  accreditorSchema,
  attestInput,
  captureDenials,
  caseInput,
  codeOf,
  COORDINATOR,
  detailsOf,
  elapseFarPastPlannedEnd,
  ENTRY,
  expectNoCompletion,
  expectTenantAndSchoolScoped,
  grants,
  INSTITUTION_ASSESSOR,
  INSTITUTION_FULL,
  LEARNER,
  learnerCtx,
  ORG,
  OUTCOME_AUTHORITY,
  outcomeInput,
  PLACEMENT,
  routeInput,
  SCOPE,
  services,
  SITE_ASSESSOR,
  SITE_FULL,
  staffCtx,
  SUPERVISOR,
  TENANT,
  world,
  World,
} from './tvet-placement-adversarial.spec-helper';

/**
 * feature-92 FR-016 (BP-BLUEPRINT-0624-001 / BP-BLUEPRINT-0624-AC-001): the
 * TVET/placement adversarial case matrix. Each case runs the real services
 * and asserts (FR-017) its authoritative result or typed denial, that no
 * completion is created, and that the case routes only to emergency,
 * transfer, review, an explicit incomplete outcome or a truthful loss.
 *
 * Acceptance evidence here is this family's own: nothing is imported from the
 * research-supervision family (feature 77), and the US-92.8 spec asserts so.
 */
const HUMAN_ROUTES = [
  'emergency',
  'transfer',
  'review',
  'explicit_incomplete',
  'truthful_loss',
];
const CLIENT_ENTRY = '33333333-3333-4333-8333-333333333333';

const syncInput = (
  patch: Partial<TvetPlacementLogSyncEntryDto> = {},
): TvetPlacementLogSyncEntryDto => ({
  client_entry_id: CLIENT_ENTRY,
  device_id: 'device-7f3a',
  device_seq: 2,
  intent_id: 'intent-fr016-sync-01',
  origin: 'online',
  client_authored_at: new Date().toISOString(),
  entry_date: '2026-11-09',
  activities_description: 'Bled the fuel system after a filter change',
  skills_learned: 'Fuel system bleeding',
  hours_worked: 5,
  week_number: 2,
  ...patch,
});

function seedSyncRecord(w: World, patch: Record<string, unknown> = {}): void {
  w.state.syncRecords.push({
    id: 'sync-seed',
    tenant_id: TENANT,
    organization_id: ORG,
    placement_id: PLACEMENT,
    author_id: LEARNER,
    logbook_id: ENTRY,
    client_entry_id: 'seed-client-entry',
    device_id: 'device-7f3a',
    device_seq: BigInt(1),
    origin: 'offline',
    content_digest: 'a'.repeat(64),
    server_received_at: new Date('2026-11-02T10:00:00.000Z'),
    client_authored_at: new Date('2026-11-02T08:00:00.000Z'),
    entry_version: 1,
    intent_id: 'intent-sync-seed',
    ...patch,
  });
}

/** Records an explicit incomplete-family outcome and links it through the case's explicit_incomplete route. */
async function closeAsExplicitIncomplete(
  w: World,
  kind: 'incomplete' | 'terminated',
  caseVersion: number,
): Promise<void> {
  const s = services(w);
  const decided = await s.outcome.record(
    PLACEMENT,
    TENANT,
    OUTCOME_AUTHORITY,
    outcomeInput(kind, w.state.placement.placement_version as number),
    SCOPE,
  );
  expect(decided.outcome_kind).toBe(kind);
  const route = await s.cases.route(
    w.state.cases[0].id,
    TENANT,
    COORDINATOR,
    routeInput('explicit_incomplete', caseVersion, { outcome_id: decided.id }),
    SCOPE,
  );
  expect(route).toMatchObject({
    route: 'explicit_incomplete',
    closes_case: true,
    outcome_id: decided.id,
  });
  expect(w.state.cases[0].state).toBe('closed');
}

describe('FR-016 TVET/placement adversarial case matrix (BP-BLUEPRINT-0624-001, BP-BLUEPRINT-0624-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => {
    denials.restore();
    jest.useRealTimers();
  });

  it('the case catalogue offers only human recovery routes: none is a completion', () => {
    expect(Array.from(PLACEMENT_CASES).length).toBeGreaterThan(0);
    for (const c of PLACEMENT_CASES) {
      expect(c.recoveryRoutes.length).toBeGreaterThan(0);
      for (const r of c.recoveryRoutes) expect(HUMAN_ROUTES).toContain(r);
      expect(JSON.stringify(c)).not.toMatch(/"completed"|auto_?complete/i);
    }
  });

  describe('unassessed vs not-yet-competent semantics', () => {
    it('with nothing assessed every gap is missing_outcome; none is reported as not passing', async () => {
      const w = world();
      const { outcome } = services(w);
      const details = await detailsOf(
        outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 3),
          SCOPE,
        ),
      );
      expect(details.unmet.length).toBe(4);
      expect(
        details.unmet.every(
          (g: { reason: string }) => g.reason === 'missing_outcome',
        ),
      ).toBe(true);
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });

    it('an assessed not-yet-competent component is not_passing while the unassessed role stays missing_outcome', async () => {
      const w = world();
      const { assessment, outcome } = services(w);
      await assessment.record(
        PLACEMENT,
        TENANT,
        SITE_ASSESSOR,
        {
          ...SITE_FULL,
          outcomes: [
            { component_key: 'practical_skill', outcome: '4' },
            { component_key: 'professional_conduct', outcome: 'competent' },
            { component_key: 'workplace_safety', outcome: 'not_yet_competent' },
          ],
        },
        SCOPE,
      );
      const details = await detailsOf(
        outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 3),
          SCOPE,
        ),
      );
      expect(details.unmet).toEqual([
        {
          component_key: 'workplace_safety',
          role: 'site_supervisor',
          reason: 'not_passing',
        },
        {
          component_key: 'workplace_safety',
          role: 'institution_assessor',
          reason: 'missing_outcome',
        },
      ]);
      expectNoCompletion(w);
    });

    it('the authority may record an explicit incomplete instead; completion stays refused', async () => {
      const w = world();
      const { outcome } = services(w);
      const row = await outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput('incomplete', 3),
        SCOPE,
      );
      expect(row).toMatchObject({
        outcome_kind: 'incomplete',
        schema_version: null,
        decided_by: OUTCOME_AUTHORITY,
      });
      expect(w.state.placement.status).toBe('incomplete');
      expectNoCompletion(w);
    });
  });

  describe('rule/schema version change before decision', () => {
    it('a stale-version adjudication is refused, prior attempts are retained, and completion is refused under the new rule', async () => {
      const w = world();
      const { assessment, outcome } = services(w);
      await assessment.record(
        PLACEMENT,
        TENANT,
        SITE_ASSESSOR,
        SITE_FULL,
        SCOPE,
      );
      w.state.schemas.push(accreditorSchema('schema-v3', 3));

      const stale = assessment.record(
        PLACEMENT,
        TENANT,
        INSTITUTION_ASSESSOR,
        INSTITUTION_FULL,
        SCOPE,
      );
      expect(await detailsOf(stale)).toEqual({ currentSchemaVersion: 3 });
      expect(w.state.components.map((c) => c.schema_version)).toEqual([
        2, 2, 2,
      ]);

      const details = await detailsOf(
        outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 3),
          SCOPE,
        ),
      );
      expect(
        details.unmet.every(
          (g: { reason: string }) => g.reason === 'missing_outcome',
        ),
      ).toBe(true);
      expectNoCompletion(w);
    });
  });

  describe('assessor independence', () => {
    it('a conflicted assessor and a conflicted outcome authority are refused; nothing is recorded', async () => {
      const w = world();
      w.state.conflicts.push(
        {
          tenant_id: TENANT,
          placement_id: PLACEMENT,
          declared_actor_id: INSTITUTION_ASSESSOR,
        },
        {
          tenant_id: TENANT,
          placement_id: PLACEMENT,
          declared_actor_id: OUTCOME_AUTHORITY,
        },
      );
      const { assessment, outcome } = services(w);
      expect(
        await codeOf(
          assessment.record(
            PLACEMENT,
            TENANT,
            INSTITUTION_ASSESSOR,
            INSTITUTION_FULL,
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
      expect(
        await codeOf(
          outcome.record(
            PLACEMENT,
            TENANT,
            OUTCOME_AUTHORITY,
            outcomeInput('incomplete', 3),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
      expect(w.state.components).toEqual([]);
      expect(w.state.outcomes).toEqual([]);
      expect(denials.lines()).toContain(
        `placement authority denied operation=placement.outcome code=${ErrorCode.PLACEMENT_ACTOR_CONFLICTED}`,
      );
      expectNoCompletion(w);
    });
  });

  describe('employer outage', () => {
    it('claims stay pending however long the outage lasts, completion is refused, and recovery is review or explicit incomplete', async () => {
      const w = world();
      const s = services(w);
      const opened = await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('employer_outage', 3),
        SCOPE,
      );
      expect(opened).toMatchObject({
        kind: 'employer_outage',
        state: 'open',
        suspended_placement: false,
      });

      elapseFarPastPlannedEnd();
      expect(
        await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
      ).toMatchObject({
        claim_state: 'claimed',
        supervisor_attestation_pending: true,
      });
      expect(
        await codeOf(
          s.outcome.record(
            PLACEMENT,
            TENANT,
            OUTCOME_AUTHORITY,
            outcomeInput('completed', 3),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET);
      jest.useRealTimers();

      expect(
        await codeOf(
          s.cases.route(
            opened.id,
            TENANT,
            COORDINATOR,
            routeInput('emergency', 1),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
      await closeAsExplicitIncomplete(w, 'incomplete', 1);
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });
  });

  describe('unsafe-site suspension', () => {
    it('suspends in the same transaction, stops attestations and activity, refuses completion, and routes only by a human', async () => {
      const w = world();
      const s = services(w);
      await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('unsafe_placement', 3),
        SCOPE,
      );
      expect(w.state.placement).toMatchObject({
        status: 'suspended',
        placement_version: 4,
      });

      expect(
        await codeOf(
          s.supervision.attestAsSupervisor(
            ENTRY,
            staffCtx(SUPERVISOR),
            attestInput(1),
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_SITE_SUSPENDED);
      await expect(
        assertPlacementActivityOpen(w.prisma as unknown as PrismaService, {
          tenantId: TENANT,
          placementId: PLACEMENT,
          operation: 'placement.log_entry.create',
        }),
      ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_SITE_SUSPENDED });
      await expect(
        s.outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 4),
          SCOPE,
        ),
      ).rejects.toBeInstanceOf(ConflictException);

      const caseId = w.state.cases[0].id;
      expect(
        await codeOf(
          s.cases.route(
            caseId,
            TENANT,
            COORDINATOR,
            routeInput('review', 1, { close: true }),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
      await s.cases.route(
        caseId,
        TENANT,
        COORDINATOR,
        routeInput('emergency', 1),
        SCOPE,
      );
      await s.cases.route(
        caseId,
        TENANT,
        COORDINATOR,
        routeInput('transfer', 2),
        SCOPE,
      );
      expect(w.state.cases[0]).toMatchObject({
        state: 'routed',
        case_version: 3,
      });
      expect(w.state.placement.status).toBe('suspended');

      await closeAsExplicitIncomplete(w, 'terminated', 3);
      expect(w.state.placement.status).toBe('terminated');
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });

    // FR-017 "unsafe activity MUST be stopped": syncPlacementLogEntry runs
    // assertPlacementActivityOpen (via tvet-logbook-activity-guard.helper)
    // before any write.
    it('a learner cannot sync a new log entry onto a suspended placement', async () => {
      const w = world();
      const s = services(w);
      await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('unsafe_placement', 3),
        SCOPE,
      );
      expect(
        await codeOf(s.sync.sync(PLACEMENT, learnerCtx(), syncInput())),
      ).toBe(ErrorCode.PLACEMENT_SITE_SUSPENDED);
      expect(w.state.entries).toHaveLength(1);
      expect(w.state.syncRecords).toHaveLength(0);
    });

    it('a replay of an entry stored before suspension returns the stored version and writes nothing new', async () => {
      const w = world();
      const s = services(w);
      const first = await s.sync.sync(PLACEMENT, learnerCtx(), syncInput());
      await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('unsafe_placement', 3),
        SCOPE,
      );
      const again = await s.sync.sync(
        PLACEMENT,
        learnerCtx(),
        syncInput({ intent_id: 'intent-fr016-sync-replay' }),
      );
      expect(again).toMatchObject({
        outcome: 'duplicate',
        sync: { logbook_id: first.sync.logbook_id },
      });
      expect(w.state.entries).toHaveLength(2);
      expect(
        await codeOf(
          s.sync.sync(
            PLACEMENT,
            learnerCtx(),
            syncInput({
              client_entry_id: '44444444-4444-4444-8444-444444444444',
              device_seq: 3,
              intent_id: 'intent-fr016-sync-new',
            }),
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_SITE_SUSPENDED);
      expect(w.state.entries).toHaveLength(2);
      expectNoCompletion(w);
    });
  });

  describe('duplicate and disputed attestation', () => {
    it('a duplicate attestation and a duplicate sync return the stored version and create no second evidence', async () => {
      const w = world();
      const s = services(w);
      const a = await s.supervision.attestAsSupervisor(
        ENTRY,
        staffCtx(SUPERVISOR),
        attestInput(1, 'intent-dup-1'),
      );
      const b = await s.supervision.attestAsSupervisor(
        ENTRY,
        staffCtx(SUPERVISOR),
        attestInput(1, 'intent-dup-2'),
      );
      expect(b.id).toBe(a.id);
      expect(w.state.attestations).toHaveLength(1);

      const first = await s.sync.sync(PLACEMENT, learnerCtx(), syncInput());
      const again = await s.sync.sync(
        PLACEMENT,
        learnerCtx(),
        syncInput({ intent_id: 'intent-fr016-sync-retry' }),
      );
      expect(first.outcome).toBe('created');
      expect(again).toMatchObject({
        outcome: 'duplicate',
        sync: { logbook_id: first.sync.logbook_id, entry_version: 1 },
      });
      expect(w.state.entries).toHaveLength(2);
      expect(again.verification).toBe('unverified_claim');
      expectNoCompletion(w);
    });

    it('a disputed entry blocks completion even when every assessment passes, and routes only to review', async () => {
      const w = world();
      const s = services(w);
      await s.assessment.record(
        PLACEMENT,
        TENANT,
        SITE_ASSESSOR,
        SITE_FULL,
        SCOPE,
      );
      await s.assessment.record(
        PLACEMENT,
        TENANT,
        INSTITUTION_ASSESSOR,
        INSTITUTION_FULL,
        SCOPE,
      );
      const dispute = await s.supervision.raiseDispute(
        ENTRY,
        staffCtx(SUPERVISOR),
        {
          entry_version: 1,
          intent_id: 'intent-fr016-dispute',
          reason: 'Hours disputed by the site',
        },
      );

      elapseFarPastPlannedEnd();
      const details = await detailsOf(
        s.outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 3),
          SCOPE,
        ),
      );
      expect(details.unmet).toEqual([
        { component_key: '*', role: null, reason: 'disputed_entry' },
      ]);
      expect(
        await codeOf(
          s.learnerAttest.attest(ENTRY, learnerCtx(), attestInput(1)),
        ),
      ).toBe(ErrorCode.PLACEMENT_ENTRY_DISPUTED);
      jest.useRealTimers();

      const opened = await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('disputed_entry', 3, { subject_id: dispute.id }),
        SCOPE,
      );
      expect(
        await codeOf(
          s.cases.route(
            opened.id,
            TENANT,
            COORDINATOR,
            routeInput('emergency', 1),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
      await s.cases.route(
        opened.id,
        TENANT,
        COORDINATOR,
        routeInput('review', 1),
        SCOPE,
      );
      expect(w.state.cases[0].state).toBe('routed');
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });
  });

  describe('early exit', () => {
    it('is recorded as an explicit incomplete with hours retained, never as completion', async () => {
      const w = world();
      const s = services(w);
      await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('early_termination', 3),
        SCOPE,
      );
      expect(
        await codeOf(
          s.outcome.record(
            PLACEMENT,
            TENANT,
            OUTCOME_AUTHORITY,
            outcomeInput('completed', 3),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET);
      await closeAsExplicitIncomplete(w, 'incomplete', 1);
      expect(w.state.entries.map((e) => e.hours_worked)).toEqual([6]);
      expectNoCompletion(w);
    });
  });

  describe('offline capacity exhaustion', () => {
    it('an offline entry beyond the approved bound is refused and not saved; undecided bounds refuse every offline entry', async () => {
      const w = world();
      seedSyncRecord(w);
      const bounded: PlacementOfflineBoundsSource = {
        bounds: async () => ({
          maxEntriesPerDevice: 1,
          maxEntryAgeSeconds: Number.MAX_SAFE_INTEGER,
          maxContentBytes: Number.MAX_SAFE_INTEGER,
        }),
      };
      const full = services(w, grants().source, bounded);
      expect(
        await codeOf(
          full.sync.sync(
            PLACEMENT,
            learnerCtx(),
            syncInput({ origin: 'offline' }),
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_OFFLINE_BOUND_EXCEEDED);
      const undecided = services(w);
      expect(
        await codeOf(
          undecided.sync.sync(
            PLACEMENT,
            learnerCtx(),
            syncInput({ origin: 'offline' }),
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_OFFLINE_BOUNDS_UNDECIDED);
      expect(w.state.entries).toHaveLength(1);
      expect(w.state.syncRecords).toHaveLength(1);
      expectNoCompletion(w);
    });
  });

  describe('schema/key interruption', () => {
    it('a withdrawn schema refuses assessment and completion with a typed code', async () => {
      const w = world();
      w.state.schemas = [];
      const { assessment, outcome } = services(w);
      expect(
        await codeOf(
          assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE),
        ),
      ).toBe(ErrorCode.PLACEMENT_SCHEMA_UNCONFIGURED);
      expect(
        await codeOf(
          outcome.record(
            PLACEMENT,
            TENANT,
            OUTCOME_AUTHORITY,
            outcomeInput('completed', 3),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_SCHEMA_UNCONFIGURED);
      expectNoCompletion(w);
    });

    it('a stored entry identity resubmitted with re-derived content (lost key) is an explicit conflict, never a merge or second entry', async () => {
      const w = world();
      seedSyncRecord(w, { client_entry_id: CLIENT_ENTRY, origin: 'online' });
      const { sync } = services(w);
      const details = await detailsOf(
        sync.sync(PLACEMENT, learnerCtx(), syncInput({ device_seq: 9 })),
      );
      expect(details).toMatchObject({
        logbookId: ENTRY,
        storedEntryVersion: 1,
        storedDigest: 'a'.repeat(64),
      });
      expect(
        await codeOf(
          sync.sync(PLACEMENT, learnerCtx(), syncInput({ device_seq: 9 })),
        ),
      ).toBe(ErrorCode.PLACEMENT_SYNC_DIVERGENT);
      expect(w.state.entries).toHaveLength(1);
      expect(w.state.syncRecords).toHaveLength(1);
      expectNoCompletion(w);
    });
  });

  describe('device loss', () => {
    it('records the declared loss as a claim beside what the server holds, and closes only as a truthful loss', async () => {
      const w = world();
      const s = services(w);
      const opened = await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('device_loss', 3, { declared_unsynced_count: 3 }),
        SCOPE,
      );
      expect(opened).toMatchObject({
        declared_unsynced_count: 3,
        synced_entry_count: 1,
      });
      expect(w.state.entries).toHaveLength(1);

      expect(
        await codeOf(
          s.cases.route(
            opened.id,
            TENANT,
            COORDINATOR,
            routeInput('transfer', 1),
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
      const loss = await s.cases.route(
        opened.id,
        TENANT,
        COORDINATOR,
        routeInput('truthful_loss', 1),
        SCOPE,
      );
      expect(loss).toMatchObject({
        route: 'truthful_loss',
        closes_case: true,
        outcome_id: null,
      });
      expect(w.state.cases[0].state).toBe('closed');
      expect(w.state.entries).toHaveLength(1);
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });
  });
});
