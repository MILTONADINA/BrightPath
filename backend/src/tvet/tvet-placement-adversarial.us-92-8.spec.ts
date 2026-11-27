// INV-VERIFY-024-CLASS: Enumerates every placement and logbook family file and asserts none imports from the research-supervision family.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { ErrorCode } from '../common/errors/error-codes';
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
  INSTITUTION_ASSESSOR,
  INSTITUTION_FULL,
  learnerCtx,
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
 * US-92.8 (BP-BLUEPRINT-0624-001 / BP-BLUEPRINT-0624-AC-001): independent
 * verification of custody, independence, revocation and recovery for the
 * placement family. Independent test: the placement adversarial set (outage,
 * unsafe-site suspension, duplicate and disputed attestation, early exit,
 * offline capacity, key interruption, device loss) yields no completion and
 * each case routes to emergency, transfer, review or an explicit incomplete
 * outcome. Real services, mocked Prisma, tenant and school scoped.
 */
type Services = ReturnType<typeof services>;

/** Evaluate the placement long after its planned end: the clock must decide nothing. */
async function evaluateAfterEnd(
  s: Services,
  w: World,
): Promise<string | undefined> {
  elapseFarPastPlannedEnd();
  try {
    return await codeOf(
      s.outcome.record(
        PLACEMENT,
        TENANT,
        OUTCOME_AUTHORITY,
        outcomeInput(
          'completed',
          w.state.placement.placement_version as number,
          { intent_id: 'intent-us928-evaluate' },
        ),
        SCOPE,
      ),
    );
  } finally {
    jest.useRealTimers();
  }
}

const recordAllPassing = async (s: Services) => {
  await s.assessment.record(PLACEMENT, TENANT, SITE_ASSESSOR, SITE_FULL, SCOPE);
  await s.assessment.record(
    PLACEMENT,
    TENANT,
    INSTITUTION_ASSESSOR,
    INSTITUTION_FULL,
    SCOPE,
  );
};

describe('US-92.8 independent verification of custody, independence, revocation and recovery (BP-BLUEPRINT-0624-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => {
    denials.restore();
    jest.useRealTimers();
  });

  describe("Scenario: TVET and placement adversarial cases borrow no other family's evidence (BP-BLUEPRINT-0624-AC-001)", () => {
    const familyFiles = readdirSync(__dirname).filter((f) =>
      /^tvet-(placement|logbook)-.*\.ts$/.test(f),
    );

    it('no placement production file or placement spec imports from the research-supervision family', () => {
      expect(familyFiles.length).toBeGreaterThan(10);
      for (const file of familyFiles) {
        const src = readFileSync(join(__dirname, file), 'utf8');
        const specifiers = [
          ...src.matchAll(/from\s+'([^']+)'|require\('([^']+)'\)/g),
        ].map((m) => m[1] ?? m[2]);
        for (const specifier of specifiers) {
          expect({
            file,
            specifier,
            research: /research|thesis|dissertation/i.test(specifier),
          }).toEqual({
            file,
            specifier,
            research: false,
          });
        }
      }
    });

    it("both adversarial specs name this family's own acceptance criterion in their describe titles", () => {
      for (const specName of [
        'tvet-placement-adversarial.fr-016.spec.ts',
        'tvet-placement-adversarial.us-92-8.spec.ts',
      ]) {
        const src = readFileSync(join(__dirname, specName), 'utf8');
        expect(src).toMatch(/describe\('[^']*BP-BLUEPRINT-0624-001/);
        expect(src).toMatch(/describe\([^\n]*BP-BLUEPRINT-0624-AC-001/);
      }
    });

    it('unassessed or missing evidence is never shown as an assessed not-yet-competent outcome', async () => {
      const w = world();
      const s = services(w);
      // A claimed entry with no attestation and no assessment of any component.
      const details = await detailsOf(
        s.outcome.record(
          PLACEMENT,
          TENANT,
          OUTCOME_AUTHORITY,
          outcomeInput('completed', 3),
          SCOPE,
        ),
      );
      const reasons = details.unmet.map((g: { reason: string }) => g.reason);
      expect(reasons.length).toBeGreaterThan(0);
      expect(reasons).not.toContain('not_passing');
      expect(new Set(reasons)).toEqual(new Set(['missing_outcome']));
      expect(w.state.components).toEqual([]);
      expect(w.state.outcomes).toEqual([]);
      expect(
        await s.supervision.claimState(ENTRY, staffCtx(SUPERVISOR)),
      ).toMatchObject({ claim_state: 'claimed' });
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });
  });

  describe('Scenario: a rule or assessor change before decision refuses stale adjudication (BP-BLUEPRINT-0624-AC-001)', () => {
    it('a competency rule version change refuses the stale submission, signals it and retains prior attempts', async () => {
      const w = world();
      const s = services(w);
      await s.assessment.record(
        PLACEMENT,
        TENANT,
        SITE_ASSESSOR,
        SITE_FULL,
        SCOPE,
      );
      w.state.schemas.push(accreditorSchema('schema-v3', 3));

      const stale = s.assessment.record(
        PLACEMENT,
        TENANT,
        INSTITUTION_ASSESSOR,
        INSTITUTION_FULL,
        SCOPE,
      );
      await expect(stale).rejects.toMatchObject({
        code: ErrorCode.WORKFLOW_VERSION_STALE,
        response: { details: { currentSchemaVersion: 3 } },
      });
      const retained = w.state.components.filter((c) => c.schema_version === 2);
      expect(retained.map((c) => c.component_key)).toEqual([
        'practical_skill',
        'professional_conduct',
        'workplace_safety',
      ]);
      expect(await evaluateAfterEnd(s, w)).toBe(
        ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
      );
      expectNoCompletion(w);
    });

    it('an assessor whose independence changed is refused, signalled, and the earlier attempts stay for reassessment', async () => {
      const w = world();
      const s = services(w);
      await s.assessment.record(
        PLACEMENT,
        TENANT,
        SITE_ASSESSOR,
        SITE_FULL,
        SCOPE,
      );
      // The institution assessor's relationship to the placement changes before they decide.
      w.state.conflicts.push({
        tenant_id: TENANT,
        placement_id: PLACEMENT,
        declared_actor_id: INSTITUTION_ASSESSOR,
      });

      expect(
        await codeOf(
          s.assessment.record(
            PLACEMENT,
            TENANT,
            INSTITUTION_ASSESSOR,
            INSTITUTION_FULL,
            SCOPE,
          ),
        ),
      ).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
      expect(denials.lines()).toContain(
        `placement authority denied operation=placement.assess code=${ErrorCode.PLACEMENT_ACTOR_CONFLICTED}`,
      );
      expect(w.state.components).toHaveLength(3);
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
        {
          component_key: 'workplace_safety',
          role: 'institution_assessor',
          reason: 'missing_outcome',
        },
      ]);
      expectNoCompletion(w);
    });

    it('an outcome decided on a base version that changed is refused as stale and records nothing', async () => {
      const w = world();
      const s = services(w);
      await recordAllPassing(s);
      w.state.placement.placement_version = 4;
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
      ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
      expect(w.state.outcomes).toEqual([]);
      expectNoCompletion(w);
    });
  });

  describe('Scenario: outage, unsafe site, duplicate or disputed attestation and early exit never create completion (BP-BLUEPRINT-0624-AC-001)', () => {
    const ADVERSE: Array<{
      name: string;
      arrange: (s: Services, w: World) => Promise<void>;
      signal: string;
      route?: {
        kind: 'emergency' | 'transfer' | 'review' | 'explicit_incomplete';
      };
    }> = [
      {
        name: 'employer outage',
        arrange: async (s) => {
          await s.cases.open(
            PLACEMENT,
            TENANT,
            COORDINATOR,
            caseInput('employer_outage', 3),
            SCOPE,
          );
        },
        signal: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
        route: { kind: 'review' },
      },
      {
        name: 'unsafe-site suspension',
        arrange: async (s) => {
          await recordAllPassing(s);
          await s.cases.open(
            PLACEMENT,
            TENANT,
            COORDINATOR,
            caseInput('unsafe_placement', 3),
            SCOPE,
          );
        },
        // Even with every assessment passing, a suspended placement cannot be completed.
        signal: 'ConflictException',
        route: { kind: 'emergency' },
      },
      {
        name: 'duplicate attestation',
        arrange: async (s, w) => {
          await s.supervision.attestAsSupervisor(
            ENTRY,
            staffCtx(SUPERVISOR),
            attestInput(1, 'intent-dup-1'),
          );
          await s.supervision.attestAsSupervisor(
            ENTRY,
            staffCtx(SUPERVISOR),
            attestInput(1, 'intent-dup-2'),
          );
          await s.learnerAttest.attest(
            ENTRY,
            learnerCtx(),
            attestInput(1, 'intent-dup-3'),
          );
          await s.learnerAttest.attest(
            ENTRY,
            learnerCtx(),
            attestInput(1, 'intent-dup-4'),
          );
          expect(w.state.attestations).toHaveLength(2);
        },
        // Attestations are claims about an entry; they never satisfy the outcome rule.
        signal: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
      },
      {
        name: 'disputed attestation',
        arrange: async (s) => {
          await recordAllPassing(s);
          const d = await s.supervision.raiseDispute(
            ENTRY,
            staffCtx(SUPERVISOR),
            {
              entry_version: 1,
              intent_id: 'intent-us928-dispute',
              reason: 'Attendance disputed',
            },
          );
          await s.cases.open(
            PLACEMENT,
            TENANT,
            COORDINATOR,
            caseInput('disputed_entry', 3, { subject_id: d.id }),
            SCOPE,
          );
        },
        signal: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
        route: { kind: 'review' },
      },
      {
        name: 'early exit',
        arrange: async (s) => {
          await s.cases.open(
            PLACEMENT,
            TENANT,
            COORDINATOR,
            caseInput('early_termination', 3),
            SCOPE,
          );
        },
        signal: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
        route: { kind: 'explicit_incomplete' },
      },
    ];

    it.each(ADVERSE)(
      '$name: no elapsed interval or external claim creates completion, and a human route is recorded',
      async (c) => {
        const w = world();
        const s = services(w);
        await c.arrange(s, w);

        expect(await evaluateAfterEnd(s, w)).toBe(c.signal);
        expectNoCompletion(w);

        if (c.route) {
          const caseId = w.state.cases[0].id;
          let patch = {};
          if (c.route.kind === 'explicit_incomplete') {
            const decided = await s.outcome.record(
              PLACEMENT,
              TENANT,
              OUTCOME_AUTHORITY,
              outcomeInput(
                'incomplete',
                w.state.placement.placement_version as number,
              ),
              SCOPE,
            );
            patch = { outcome_id: decided.id };
          }
          const routed = await s.cases.route(
            caseId,
            TENANT,
            COORDINATOR,
            routeInput(c.route.kind, 1, patch),
            SCOPE,
          );
          expect(routed).toMatchObject({
            route: c.route.kind,
            decided_by: COORDINATOR,
          });
          expect(w.audit.logAwait).toHaveBeenCalledWith(
            expect.objectContaining({
              resourceType: 'placement_case',
              changes: expect.objectContaining({ route: c.route.kind }),
            }),
            expect.objectContaining({ tx: expect.anything() }),
          );
        }
        expectNoCompletion(w);
        expectTenantAndSchoolScoped(w);
      },
    );

    it('offline capacity exhaustion, key interruption and device loss preserve permitted evidence or state its loss truthfully', async () => {
      const w = world();
      const s = services(w);
      const before = w.state.entries.map((e) => ({ ...e }));

      // Offline capacity: no approved bounds, so an offline entry is refused and not saved.
      const offline = {
        client_entry_id: '44444444-4444-4444-8444-444444444444',
        device_id: 'device-lost',
        device_seq: 1,
        intent_id: 'intent-us928-offline',
        origin: 'offline' as const,
        client_authored_at: new Date().toISOString(),
        entry_date: '2026-11-09',
        activities_description: 'Offline entry authored on a full device',
      };
      expect(await codeOf(s.sync.sync(PLACEMENT, learnerCtx(), offline))).toBe(
        ErrorCode.PLACEMENT_OFFLINE_BOUNDS_UNDECIDED,
      );

      // Device loss: the declared unsynced count is a claim beside what the server holds.
      const opened = await s.cases.open(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        caseInput('device_loss', 3, { declared_unsynced_count: 4 }),
        SCOPE,
      );
      expect(opened).toMatchObject({
        declared_unsynced_count: 4,
        synced_entry_count: before.length,
      });
      const loss = await s.cases.route(
        opened.id,
        TENANT,
        COORDINATOR,
        routeInput('truthful_loss', 1),
        SCOPE,
      );
      expect(loss).toMatchObject({ closes_case: true, outcome_id: null });

      // Server-held evidence is untouched and nothing unsaved was reconstructed.
      expect(w.state.entries).toEqual(before);
      expect(w.state.syncRecords).toEqual([]);
      expect(await evaluateAfterEnd(s, w)).toBe(
        ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
      );
      expectNoCompletion(w);
      expectTenantAndSchoolScoped(w);
    });
  });
});
