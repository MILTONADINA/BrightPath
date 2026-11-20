import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import {
  SecurityOperationsCapabilityGuard,
  SECURITY_CAPABILITY_KEY,
} from './security-operations-capability.guard';
import {
  SECURITY_OPERATIONS_CAPABILITIES,
  SECURITY_CAPABILITY_RECORD,
} from '../common/capabilities/security-operations.capabilities';
import {
  capabilityPermitsRecord,
  containsCompletionClaim,
  isAllowlistedSecurityOfflineOperation,
  SECURITY_OPS_COPY,
  securityOutagePresentation,
  type SecurityRecordKind,
} from '../common/graph-security-operations-policy-helper';
import {
  actorOf,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const GUARD = '33333333-3333-4333-8333-333333333333';
const OTHER = '66666666-6666-4666-8666-666666666666';
const ROUND = '77777777-7777-4777-8777-777777777777';
const ROUND_2 = '78787878-7878-4787-8787-787878787878';
const ENTRY = '44444444-4444-4444-8444-444444444444';
const ENTRY_2 = '45454545-4545-4545-8545-454545454545';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const windowStart = new Date('2026-05-01T20:00:00Z');
const windowEnd = new Date('2026-05-01T22:00:00Z');
const inWindow = '2026-05-01T21:00:00.000Z';
const onTime = new Date('2026-05-01T21:30:00Z');
const nextDay = new Date('2026-05-02T08:00:00Z');
const STRICT = {
  requireLocationFix: true,
  requireCaptureInWindow: true,
  allowLate: false,
};

function roundSetup(rule: unknown = STRICT, roundId = ROUND) {
  const db = new SecurityOpsFakeDb();
  db.seed('security_round_assignments', {
    id: uuid(900),
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    round_id: roundId,
    officer_id: GUARD,
    window_start: windowStart,
    window_end: windowEnd,
    required_checkpoints: ['Gate A', 'Gate B', 'Gate C'],
    completion_rule: rule,
  });
  return {
    db,
    rounds: new SecurityRoundObservationsService(
      db as unknown as PrismaService,
    ),
    me: actorOf(GUARD),
  };
}
const obs = (
  n: number,
  checkpoint: string,
  location_present = true,
  captured_at = inWindow,
) => ({ id: uuid(n), checkpoint, captured_at, location_present });

describe('feature 33 rounds (BP-SECURITY-ROUND-001)', () => {
  it('BP-SECURITY-ROUND-001 FR-010: an observation needs the guard own assignment and stores capture provenance', async () => {
    const { db, rounds, me } = roundSetup();
    const onTimeFix = await rounds.record(
      me,
      ROUND,
      obs(1, 'Gate A', true),
      onTime,
    );
    expect(onTimeFix.observation).toMatchObject({
      late: false,
      location_present: true,
      captured_at: new Date(inWindow),
      synced_at: onTime,
    });
    const lateNoFix = await rounds.record(
      me,
      ROUND,
      obs(2, 'Gate B', false),
      nextDay,
    );
    expect(lateNoFix.observation).toMatchObject({
      late: true,
      location_present: false,
      captured_at: new Date(inWindow),
      synced_at: nextDay,
    });
    // Device-captured time and server sync time are two distinct facts.
    expect(lateNoFix.observation.captured_at.getTime()).not.toBe(
      lateNoFix.observation.synced_at.getTime(),
    );
    expect(
      db
        .rows('security_round_observations')
        .map((r) => [r.late, r.location_present]),
    ).toEqual([
      [false, true],
      [true, false],
    ]);
    // A round nobody assigned to this guard accepts nothing.
    db.seed('security_round_assignments', {
      id: uuid(901),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      round_id: ROUND_2,
      officer_id: OTHER,
      window_start: windowStart,
      window_end: windowEnd,
      required_checkpoints: ['X'],
      completion_rule: STRICT,
    });
    await expect(
      rounds.record(me, ROUND_2, obs(3, 'X'), onTime),
    ).rejects.toMatchObject({ code: 'SECURITY.ROUND.NOT_ASSIGNED' });
    await expect(
      rounds.record(me, uuid(999), obs(4, 'X'), onTime),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    expect(db.rows('security_round_observations')).toHaveLength(2);
  });

  it('BP-SECURITY-ROUND-001 FR-010: row count and sync time never derive completed', async () => {
    const { db, rounds, me } = roundSetup();
    // Many rows for one checkpoint (more rows than required checkpoints).
    for (const n of [1, 2, 3, 4])
      await rounds.record(me, ROUND, obs(n, 'Gate A'), onTime);
    expect(db.rows('security_round_observations')).toHaveLength(4);
    const view = await rounds.get(me, ROUND);
    expect(view.state).toBe('incomplete');
    expect(view.missing).toEqual(['Gate B', 'Gate C']);
    expect(view.progress).toBe('1 of 3 checkpoints observed');
    // Prompt syncing of the rest, without a fix, still does not complete it.
    await rounds.record(me, ROUND, obs(5, 'Gate B', false), onTime);
    await rounds.record(me, ROUND, obs(6, 'Gate C', false), onTime);
    const afterSync = await rounds.get(me, ROUND);
    expect(afterSync.state).toBe('flagged');
    expect(afterSync.non_qualifying).toEqual(['Gate B', 'Gate C']);
    expect(afterSync.state).not.toBe('completed');
  });

  it('BP-SECURITY-ROUND-001 FR-011: completion follows the configured rule; missing fix, outside window or late sync leave it flagged', async () => {
    const strict = roundSetup();
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
    ] as const)
      await strict.rounds.record(strict.me, ROUND, obs(n, cp), onTime);
    // Third captured BEFORE the window opened, with a fix, synced on time.
    await strict.rounds.record(
      strict.me,
      ROUND,
      obs(3, 'Gate C', true, '2026-05-01T19:00:00.000Z'),
      onTime,
    );
    const outside = await strict.rounds.get(strict.me, ROUND);
    expect(outside).toMatchObject({
      state: 'flagged',
      non_qualifying: ['Gate C'],
      missing: [],
    });
    // A qualifying re-observation of the same checkpoint completes it.
    await strict.rounds.record(
      strict.me,
      ROUND,
      obs(4, 'Gate C', true),
      onTime,
    );
    expect((await strict.rounds.get(strict.me, ROUND)).state).toBe('completed');

    // Late sync alone: flagged under allowLate=false, completed under allowLate=true.
    for (const [allowLate, state] of [
      [false, 'flagged'],
      [true, 'completed'],
    ] as const) {
      const { rounds, me } = roundSetup({ ...STRICT, allowLate });
      for (const [n, cp] of [
        [1, 'Gate A'],
        [2, 'Gate B'],
        [3, 'Gate C'],
      ] as const)
        await rounds.record(me, ROUND, obs(n, cp), nextDay);
      expect((await rounds.get(me, ROUND)).state).toBe(state);
    }
    // A malformed configured rule falls back to the strictest one.
    const malformed = roundSetup({ requireLocationFix: 'no' });
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
    ] as const)
      await malformed.rounds.record(
        malformed.me,
        ROUND,
        obs(n, cp, false),
        onTime,
      );
    expect((await malformed.rounds.get(malformed.me, ROUND)).state).toBe(
      'flagged',
    );
  });

  it('BP-SECURITY-ROUND-001 FR-012: replays reconcile to one row, never overwrite, and reveal nothing about others', async () => {
    const { db, rounds, me } = roundSetup();
    expect(
      isAllowlistedSecurityOfflineOperation(
        'security_round_observation.record',
      ),
    ).toBe(true);
    expect(
      isAllowlistedSecurityOfflineOperation('security_visitor_entry.register'),
    ).toBe(false);
    expect(isAllowlistedSecurityOfflineOperation('http.post')).toBe(false);
    const first = await rounds.record(
      me,
      ROUND,
      obs(1, 'Gate A', true),
      onTime,
    );
    const replay = await rounds.record(
      me,
      ROUND,
      obs(1, 'Gate A', true),
      nextDay,
    );
    expect(replay.outcome).toBe('duplicate_reconciled');
    expect(replay.observation).toEqual(first.observation);
    // The same id with a different payload is refused and changes nothing.
    await expect(
      rounds.record(me, ROUND, obs(1, 'Gate B', false), nextDay),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(db.rows('security_round_observations')).toHaveLength(1);
    expect(db.rows('security_round_observations')[0]).toMatchObject({
      checkpoint: 'Gate A',
      location_present: true,
      synced_at: onTime,
    });
    // Another officer's data and ids never appear in any response.
    db.seed('security_round_observations', {
      id: uuid(50),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      round_id: ROUND,
      officer_id: OTHER,
      checkpoint: 'Gate B',
      captured_at: new Date(inWindow),
      synced_at: onTime,
      location_present: true,
      late: false,
      status: 'clear',
      request_digest: 'x',
    });
    const view = await rounds.get(me, ROUND);
    expect(view.observations.map((o) => o.id)).toEqual([uuid(1)]);
    const body = JSON.stringify([first, replay, view]);
    expect(body).not.toContain(OTHER);
    expect(body).not.toContain(uuid(50));
    expect(Object.keys(view.observations[0]).sort()).toEqual([
      'captured_at',
      'checkpoint',
      'id',
      'late',
      'location_present',
      'round_id',
      'status',
      'synced_at',
    ]);
  });
});

describe('feature 33 operation privacy (BP-SECURITY-OPERATION-PRIVACY-001)', () => {
  it('BP-SECURITY-OPERATION-PRIVACY-001 FR-007: each capability opens exactly its own record family', () => {
    const kinds: SecurityRecordKind[] = [
      'round',
      'visitor',
      'incident',
      'work_order',
    ];
    for (const capability of SECURITY_OPERATIONS_CAPABILITIES) {
      for (const kind of kinds) {
        expect(capabilityPermitsRecord([capability], kind)).toBe(
          SECURITY_CAPABILITY_RECORD[capability] === kind,
        );
      }
    }
    // A role label or an unknown name opens nothing.
    for (const kind of kinds)
      expect(
        capabilityPermitsRecord(
          ['security_guard', 'admin', 'principal', '__proto__'],
          kind,
        ),
      ).toBe(false);
    // The round capability alone permits only rounds.
    expect(
      kinds.filter((k) =>
        capabilityPermitsRecord(['security.round.record'], k),
      ),
    ).toEqual(['round']);
  });

  it('BP-SECURITY-OPERATION-PRIVACY-001 FR-007: a round-only principal reads no visitor or incident data through rounds, lists or the visitor route guard', async () => {
    const db = new SecurityOpsFakeDb();
    for (const p of [GUARD, OTHER]) seedProfile(db, p);
    db.seed('security_round_assignments', {
      id: uuid(900),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      round_id: ROUND,
      officer_id: GUARD,
      window_start: windowStart,
      window_end: windowEnd,
      required_checkpoints: ['Gate A'],
      completion_rule: STRICT,
    });
    db.seed('security_entry_procedures', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version: 1,
      required_fields: ['phone'],
      retention_class: 'visitor_entry_lb08',
      day_boundary_minutes: 0,
    });
    db.seed('security_retention_policies', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      record_kind: 'incident_evidence',
      retention_class: 'incident_lb08',
      period_days: 365,
      version: 1,
    });
    db.seed('facility_work_order_types', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      type_code: 'lock',
      version: 1,
      required_evidence_kinds: ['note'],
    });
    const prisma = db as unknown as PrismaService;
    const steward = actorOf(OTHER);
    await new SecurityVisitorEntriesService(prisma).register(
      steward,
      {
        id: ENTRY,
        visitor_name: 'Visitor Zed',
        purpose: 'Meeting',
        phone: '0700000001',
      },
      windowStart,
    );
    await new SecurityIncidentEvidenceService(prisma).record(
      steward,
      {
        id: uuid(60),
        incident_type: 'theft',
        severity: 'low',
        title: 'Missing bag',
        description: 'Secret allegation text',
        location: 'Hall',
      },
      windowStart,
    );
    await new FacilityWorkOrdersService(prisma).create(
      steward,
      {
        id: uuid(61),
        type_code: 'lock',
        title: 'Order title',
        location_label: 'Hall',
      },
      windowStart,
    );

    const rounds = new SecurityRoundObservationsService(prisma);
    await rounds.record(actorOf(GUARD), ROUND, obs(1, 'Gate A'), onTime);
    const surfaces = JSON.stringify([
      await rounds.get(actorOf(GUARD), ROUND),
      await rounds.listOwnAssignments(actorOf(GUARD), {}),
    ]);
    for (const secret of [
      'Visitor Zed',
      '0700000001',
      'Missing bag',
      'Secret allegation text',
      'Order title',
      ENTRY,
      uuid(60),
      uuid(61),
      OTHER,
    ]) {
      expect(surfaces).not.toContain(secret);
    }
    // The round services touched no visitor, incident or work-order table.
    const roundCalls = db.calls.filter((c) =>
      c.table.startsWith('security_round'),
    );
    expect(roundCalls.length).toBeGreaterThan(0);
    const touched = new Set(
      db.calls
        .slice(
          db.calls.findIndex(
            (c) =>
              c.table.startsWith('security_round') &&
              c.args.where &&
              (c.args.where as Record<string, unknown>).officer_id === GUARD,
          ),
        )
        .map((c) => c.table),
    );
    expect(
      [...touched].filter((t) => /visitor|incident|work_order/.test(t)),
    ).toEqual([]);

    // Search/list routes of the other families refuse the round-only grant.
    const guard = new SecurityOperationsCapabilityGuard(new Reflector(), {
      grantedCapabilities: async () => ['security.round.record'],
    });
    const proto = SecurityOperationsController.prototype as unknown as Record<
      string,
      object
    >;
    const ctx = {
      getHandler: () => proto.list,
      getClass: () => SecurityOperationsController,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: GUARD, tenant_id: TENANT } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(ctx)).rejects.toMatchObject({
      code: 'SECURITY.CAPABILITY.REQUIRED',
    });
    expect(
      Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        SecurityRoundObservationsController.prototype.record,
      ),
    ).toEqual(['security.round.record']);
    // Other schools' stewards likewise see none of it through the round view.
    expect(
      db
        .rows('security_visitor_entries')
        .every((e) => e.organization_id === SCHOOL_A),
    ).toBe(true);
    await expect(
      rounds.get(actorOf(GUARD, SCHOOL_B), ROUND),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
  });

  it('BP-SECURITY-OPERATION-PRIVACY-001 FR-008: outage or any state of a round carries no completion language and defaults to the manual procedure', async () => {
    // Fail-closed on anything that is not an explicit true/true.
    for (const input of [
      { connectivity: false, backendReachable: false },
      { connectivity: undefined, backendReachable: true },
      { connectivity: true, backendReachable: 'yes' },
      { connectivity: 1, backendReachable: 1 },
    ] as never[]) {
      expect(securityOutagePresentation(input)).toMatchObject({
        mode: 'manual_procedure',
        text: SECURITY_OPS_COPY.manualProcedure,
        completionClaimsAllowed: false,
      });
    }
    expect(
      securityOutagePresentation({
        connectivity: true,
        backendReachable: true,
      }),
    ).toEqual({ mode: 'live', text: null, completionClaimsAllowed: false });
    expect(containsCompletionClaim(SECURITY_OPS_COPY.manualProcedure)).toBe(
      false,
    );
    // Every string the round view can show - incomplete, flagged or completed -
    // is a count or a state word, never evacuation/headcount/access claims.
    const scenarios: Array<[unknown, boolean, string]> = [
      [STRICT, false, 'flagged'],
      [STRICT, true, 'completed'],
      [{ ...STRICT, requireLocationFix: false }, true, 'completed'],
    ];
    for (const [rule, fix, state] of scenarios) {
      const { rounds, me } = roundSetup(rule);
      for (const [n, cp] of [
        [1, 'Gate A'],
        [2, 'Gate B'],
        [3, 'Gate C'],
      ] as const)
        await rounds.record(me, ROUND, obs(n, cp, fix), onTime);
      const view = await rounds.get(me, ROUND);
      expect(view.state).toBe(state === 'flagged' ? 'flagged' : 'completed');
      for (const text of [view.state, view.progress])
        expect(containsCompletionClaim(text)).toBe(false);
    }
    const none = roundSetup();
    for (const text of [
      (await none.rounds.get(none.me, ROUND)).state,
      (await none.rounds.get(none.me, ROUND)).progress,
    ])
      expect(containsCompletionClaim(text)).toBe(false);
    expect(containsCompletionClaim('Evacuation complete')).toBe(true);
  });

  it('BP-SECURITY-OPERATION-PRIVACY-001 FR-009: the copy denies emergency authority and no capability or operation is an emergency control', () => {
    expect(SECURITY_OPS_COPY.notAnEmergencyControl).toMatch(
      /does not open doors, control access, run an evacuation or replace/,
    );
    expect(SECURITY_OPS_COPY.visitorProcedureRecorded).toMatch(
      /not a clearance and grants no access/,
    );
    for (const name of [...SECURITY_OPERATIONS_CAPABILITIES]) {
      expect(name).not.toMatch(
        /emergency|evacuat|lockdown|door|access\.control|unlock/i,
      );
    }
    for (const copy of Object.values(SECURITY_OPS_COPY))
      expect(copy).not.toMatch(/\b(?:unlock|lockdown|evacuate now)\b/i);
  });
});

describe('feature 33 visitor entries (BP-SECURITY-VISITOR-ENTRY-001)', () => {
  function visitorSetup(requiredFields: string[] = [], boundary = 0) {
    const db = new SecurityOpsFakeDb();
    db.seed('security_entry_procedures', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version: 3,
      required_fields: requiredFields,
      retention_class: 'visitor_entry_lb08',
      day_boundary_minutes: boundary,
    });
    return {
      db,
      service: new SecurityVisitorEntriesService(
        db as unknown as PrismaService,
      ),
      me: actorOf(GUARD),
    };
  }
  const day1 = new Date('2026-05-01T09:00:00Z');
  const day2 = new Date('2026-05-02T09:00:00Z');

  it('BP-SECURITY-VISITOR-ENTRY-001 FR-013: the stored row holds name and purpose, a stated retention class and no identity column by default', async () => {
    const { db, service, me } = visitorSetup();
    const created = await service.register(
      me,
      { id: ENTRY, visitor_name: ' Ama ', purpose: ' Meeting ' },
      day1,
    );
    expect(created).toMatchObject({ visitor_name: 'Ama', purpose: 'Meeting' });
    const row = db.rows('security_visitor_entries')[0];
    expect(row).toMatchObject({
      visitor_name: 'Ama',
      purpose: 'Meeting',
      retention_class: 'visitor_entry_lb08',
      procedure_version: 3,
    });
    expect(
      [row.id_document_number, row.phone, row.email].map((v) => v ?? null),
    ).toEqual([null, null, null]);
    const body = JSON.stringify(created);
    expect(body).not.toMatch(/id_document_number|phone|email/);
    // A procedure naming only the phone stores that one field and no other.
    const named = visitorSetup(['phone']);
    await named.service.register(
      named.me,
      {
        id: ENTRY_2,
        visitor_name: 'Kofi',
        purpose: 'Delivery',
        phone: '0700000002',
      },
      day1,
    );
    const stored = named.db.rows('security_visitor_entries')[0];
    expect(stored.phone).toBe('0700000002');
    expect(
      [stored.id_document_number, stored.email].map((v) => v ?? null),
    ).toEqual([null, null]);
    await expect(
      named.service.register(
        named.me,
        {
          id: uuid(5),
          visitor_name: 'K',
          purpose: 'P',
          phone: '1',
          email: 'a@b.c',
        },
        day1,
      ),
    ).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.FIELD_NOT_PERMITTED',
      details: { fields: ['email'] },
    });
  });

  it('BP-SECURITY-VISITOR-ENTRY-001 FR-014: registering writes only entry, history and audit and states staff performed the procedure, not clearance', async () => {
    const { db, service, me } = visitorSetup();
    const created = await service.register(
      me,
      { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
      day1,
    );
    expect(created).toMatchObject({
      staff_performed_procedure: true,
      cleared: false,
    });
    expect(db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_visitor_entries',
      'security_visitor_entry_events',
    ]);
    for (const table of [
      'profiles',
      'user_roles',
      'role_grants',
      'sessions',
      'invitations',
      'security_sessions',
      'tenant_permissions',
    ]) {
      expect(db.rows(table)).toHaveLength(0);
    }
    // Exit and a replayed registration also create no principal-like record.
    await service.exit(me, ENTRY, { intent_id: uuid(1) }, day1);
    await service.register(
      me,
      { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
      day1,
    );
    expect(db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_visitor_entries',
      'security_visitor_entry_events',
    ]);
    expect(created).not.toHaveProperty('user_id');
    expect(created).not.toHaveProperty('token');
    expect(
      containsCompletionClaim(SECURITY_OPS_COPY.visitorProcedureRecorded),
    ).toBe(false);
  });

  it('BP-SECURITY-VISITOR-ENTRY-001 FR-015: exit, expiry and correction append minimum-data history, never rewrite the entry and reads need the capability', async () => {
    const { db, service, me } = visitorSetup();
    await service.register(
      me,
      { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
      day1,
    );
    await service.register(
      me,
      { id: ENTRY_2, visitor_name: 'Kofi', purpose: 'Delivery' },
      day1,
    );
    const original = JSON.stringify(
      db
        .rows('security_visitor_entries')
        .map((e) => ({ ...e, exited_at: undefined, expired_at: undefined })),
    );
    await service.correct(
      me,
      ENTRY,
      { intent_id: uuid(1), reason: 'typo', visitor_name: 'Ama K.' },
      day1,
    );
    await service.exit(me, ENTRY, { intent_id: uuid(2) }, day1);
    // Expiry is appended once however often the list is read afterwards.
    await service.list(me, {}, day2);
    await service.list(me, {}, day2);
    const events = db.rows('security_visitor_entry_events');
    expect(events.map((e) => [e.entry_id, e.event_type])).toEqual([
      [ENTRY, 'registered'],
      [ENTRY_2, 'registered'],
      [ENTRY, 'corrected'],
      [ENTRY, 'exited'],
      [ENTRY_2, 'expired'],
    ]);
    // Original rows still hold the original values; only close markers moved.
    expect(
      JSON.stringify(
        db
          .rows('security_visitor_entries')
          .map((e) => ({ ...e, exited_at: undefined, expired_at: undefined })),
      ),
    ).toBe(original);
    expect(db.rows('security_visitor_entries')).toHaveLength(2);
    expect(
      db.rows('security_visitor_entries').find((e) => e.id === ENTRY)
        ?.visitor_name,
    ).toBe('Ama');
    // History holds no phone, email or document number.
    for (const e of events)
      expect(
        Object.keys(e.changes as object).filter((k) =>
          /phone|email|id_document/.test(k),
        ),
      ).toEqual([]);
    // An expired entry cannot be rewritten as departed.
    await expect(
      service.exit(me, ENTRY_2, { intent_id: uuid(3) }, day2),
    ).rejects.toMatchObject({ code: 'SECURITY.VISITOR.ENTRY_CLOSED' });
    // Reads are limited to the visitor capability and the school.
    expect(
      Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        SecurityOperationsController.prototype.list,
      ),
    ).toEqual(['security.visitor.record']);
    expect(
      (await service.list(actorOf(GUARD, SCHOOL_B), {}, day2)).data,
    ).toEqual([]);
  });
});
