import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { AttendanceCommitReadController } from '../attendance/attendance-commit-read.controller';
import { AttendanceConfiguredCommitController } from '../attendance/attendance-configured-commit.controller';
import { AttendanceConfiguredSessionController } from '../attendance/attendance-configured-session.controller';
import { AttendanceCorrectionController } from '../attendance/attendance-correction.controller';
import { AttendanceMarkableClassesController } from '../attendance/attendance-markable-classes.controller';
import { AttendancePolicyController } from '../attendance/attendance-policy.controller';
import { RecordBoundariesAttendanceProjectionsController } from '../record-boundaries/attendance-projections/attendance-projections.controller';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 23-28 (attendance; P2 piece P1, CTO decisions
 * OPEN-1 and OPEN-2 as corrected 2026-11-25): each entry names exactly one
 * row, and a row whose effect spans routes has one entry per route. Each
 * entry's one binding is the compiled route of the handler that performs its
 * part of the row's effect, and the installed execution registry resolves
 * that handler to `executionOperationId(binding)` at the SCHOOL scope the
 * handler predicates. Row 23 (policy) has two writes, draft and publish, and
 * two reads. Under the delegated decision of 2026-12-11 (delegated, NOT
 * owner-signed; docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md) row 27
 * also owns the committed-register read and row 28 owns the three
 * configured-session reads. Row 26 also owns the list of classes the caller
 * may commit for (feature 31 FR-047). Row 25 (capture) has no entry: capture is
 * part of the row 26 commit. The two record-boundaries projection reads stay
 * out.
 */

const sessions = AttendanceConfiguredSessionController.prototype;
const commits = AttendanceConfiguredCommitController.prototype;
const corrections = AttendanceCorrectionController.prototype;
const commitRead = AttendanceCommitReadController.prototype;
const markable = AttendanceMarkableClassesController.prototype;
const policies = AttendancePolicyController.prototype;
const projections = RecordBoundariesAttendanceProjectionsController.prototype;

const CONTROLLERS: readonly DiscoveredController[] = [
  {
    metatype: AttendanceConfiguredSessionController,
    handlers: [sessions.open, sessions.list, sessions.get, sessions.roster],
  },
  {
    metatype: AttendanceConfiguredCommitController,
    handlers: [commits.commit],
  },
  { metatype: AttendanceCorrectionController, handlers: [corrections.correct] },
  {
    metatype: AttendanceMarkableClassesController,
    handlers: [markable.findMarkableClasses],
  },
  {
    metatype: AttendanceCommitReadController,
    handlers: [commitRead.committed],
  },
  {
    metatype: AttendancePolicyController,
    handlers: [
      policies.createDraft,
      policies.list,
      policies.current,
      policies.publish,
    ],
  },
  {
    metatype: RecordBoundariesAttendanceProjectionsController,
    handlers: [projections.learnerCourses, projections.rosterLearners],
  },
];

const ROWS = [
  {
    row: 23,
    requirement: 'BP-ATTENDANCE-POLICY-001',
    id: 'attendance.policy.draft',
    binding: 'POST /api/v1/attendance/policies',
    controller: AttendancePolicyController,
    handler: policies.createDraft,
    effect: 'write',
  },
  {
    row: 23,
    requirement: 'BP-ATTENDANCE-POLICY-001',
    id: 'attendance.policy.publish',
    binding: 'POST /api/v1/attendance/policies/:id/publish',
    controller: AttendancePolicyController,
    handler: policies.publish,
    effect: 'write',
  },
  {
    row: 24,
    requirement: 'BP-ATTENDANCE-SESSION-001',
    id: 'attendance.session.open',
    binding: 'POST /api/v1/attendance/configured-sessions',
    controller: AttendanceConfiguredSessionController,
    handler: sessions.open,
    effect: 'write',
  },
  {
    row: 26,
    requirement: 'BP-ATTENDANCE-COMMIT-001',
    id: 'attendance.session.commit',
    binding: 'POST /api/v1/attendance/configured-sessions/:id/commits',
    controller: AttendanceConfiguredCommitController,
    handler: commits.commit,
    effect: 'write',
  },
  // The class list behind the row 26 commit (feature 31 FR-047). Ledger BM-128;
  // review merge-receipts/verifier-class-list-b1381a0371.json; supervisor
  // ruling 2026-12-23, owner confirms before main.
  {
    row: 26,
    requirement: 'BP-ATTENDANCE-MARKABLE-CLASS-LIST-001',
    id: 'attendance.class.markable_list',
    binding: 'GET /api/v1/attendance/markable-classes',
    controller: AttendanceMarkableClassesController,
    handler: markable.findMarkableClasses,
    effect: 'read',
  },
  {
    row: 27,
    requirement: 'BP-ATTENDANCE-CORRECT-001',
    id: 'attendance.mark.correct',
    binding: 'POST /api/v1/attendance/commits/:id/corrections',
    controller: AttendanceCorrectionController,
    handler: corrections.correct,
    effect: 'write',
  },
  {
    row: 23,
    requirement: 'BP-ATTENDANCE-POLICY-001',
    id: 'attendance.policy.list',
    binding: 'GET /api/v1/attendance/policies',
    controller: AttendancePolicyController,
    handler: policies.list,
    effect: 'read',
  },
  {
    row: 23,
    requirement: 'BP-ATTENDANCE-POLICY-001',
    id: 'attendance.policy.current',
    binding: 'GET /api/v1/attendance/policies/current',
    controller: AttendancePolicyController,
    handler: policies.current,
    effect: 'read',
  },
  {
    row: 27,
    requirement: 'BP-ATTENDANCE-CORRECT-001',
    id: 'attendance.commit.read',
    binding: 'GET /api/v1/attendance/configured-sessions/:id/commit',
    controller: AttendanceCommitReadController,
    handler: commitRead.committed,
    effect: 'read',
  },
  {
    row: 28,
    requirement: 'BP-ATTENDANCE-PROJECTION-001',
    id: 'attendance.session.list',
    binding: 'GET /api/v1/attendance/configured-sessions',
    controller: AttendanceConfiguredSessionController,
    handler: sessions.list,
    effect: 'read',
  },
  {
    row: 28,
    requirement: 'BP-ATTENDANCE-PROJECTION-001',
    id: 'attendance.session.read',
    binding: 'GET /api/v1/attendance/configured-sessions/:id',
    controller: AttendanceConfiguredSessionController,
    handler: sessions.get,
    effect: 'read',
  },
  {
    row: 28,
    requirement: 'BP-ATTENDANCE-PROJECTION-001',
    id: 'attendance.session.roster',
    binding: 'GET /api/v1/attendance/configured-sessions/:id/roster',
    controller: AttendanceConfiguredSessionController,
    handler: sessions.roster,
    effect: 'read',
  },
] as const;

/** Every entry each mapped row owns (OPEN-2: several entries per row allowed). */
function idsForRow(requirement: string): string[] {
  return ROWS.filter((r) => r.requirement === requirement).map((r) => r.id);
}

const NOT_MAPPED = ['BP-ATTENDANCE-CAPTURE-001'] as const;

/** The generated static route inventory (scripts/generate-operation-catalogue.mjs). */
function inventoryIds(): Set<string> {
  const raw = readFileSync(
    join(__dirname, '..', '..', 'operation-catalogue.json'),
    'utf8',
  );
  const doc = JSON.parse(raw) as { operations: { id: string }[] };
  return new Set(doc.operations.map((op) => op.id));
}

const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, CONTROLLERS);

describe('FIRST_SCHOOL_PORTAL_V1 rows 23-28 release-catalogue entries', () => {
  it.each(ROWS)(
    'row $row $requirement owns exactly its typed entries, including $id',
    ({ requirement, id, binding, effect }) => {
      const forRow = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.requirement_id === requirement,
      );
      expect(forRow.map((e) => e.catalogue_operation_id)).toEqual(
        idsForRow(requirement),
      );
      const entry = forRow.find((e) => e.catalogue_operation_id === id)!;
      expect(entry).toBeDefined();
      expect(entry.binding).toBe(binding);
      expect(entry.operation_class).toBe('BUSINESS_HTTP');
      expect(entry.artifact_member).toBe(BACKEND_ARTIFACT_MEMBER);
      expect(entry.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
      if (effect === 'write') {
        expect(entry.effect_class).toBe('ZERO_OR_ONE');
        expect(entry.idempotency).toBe('INTENT_ID');
        expect(entry.gates).toContain('intent-idempotency');
      } else {
        expect(entry.effect_class).toBe('NONE');
        expect(entry.idempotency).toBe('NONE');
        expect(entry.gates).not.toContain('intent-idempotency');
      }
      expect(entry.gates).toEqual(
        expect.arrayContaining([
          'school-capability',
          'tenant-school-predicate',
        ]),
      );
      expect(entry.acceptance_ids.length).toBeGreaterThan(0);
      expect(validateCatalogueEntry(entry)).toEqual([]);
    },
  );

  it.each(ROWS)(
    'row $row binding resolves to the registered controller route',
    ({ binding, controller, handler }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
    },
  );

  it.each(ROWS)(
    'row $row: the execution registry declares the handler as $binding at SCHOOL scope',
    ({ binding, handler }) => {
      const definition = registry.definitions.get(handler);
      expect(definition).toBeDefined();
      expect(definition!.operation_id).toBe(executionOperationId(binding));
      expect(definition!.operation_id).toBe(`backend:${binding}`);
      expect(definition!.kind).toBe('HTTP');
      expect(definition!.scope_kind).toBe('SCHOOL');
      expect(definition!.authentication).toBe('USER');
    },
  );

  it('row 23 has exactly four entries: draft and publish, then the list and current reads', () => {
    const forRow = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.requirement_id === 'BP-ATTENDANCE-POLICY-001',
    );
    expect(forRow.map((e) => [e.catalogue_operation_id, e.binding])).toEqual([
      ['attendance.policy.draft', 'POST /api/v1/attendance/policies'],
      [
        'attendance.policy.publish',
        'POST /api/v1/attendance/policies/:id/publish',
      ],
      ['attendance.policy.list', 'GET /api/v1/attendance/policies'],
      ['attendance.policy.current', 'GET /api/v1/attendance/policies/current'],
    ]);
    expect(new Set(forRow.map((e) => e.scope_kind))).toEqual(
      new Set(['TENANT_SCHOOL_RESOURCE']),
    );
    for (const e of forRow.slice(1)) {
      expect(e.acceptance_ids).toEqual(forRow[0].acceptance_ids);
    }
    expect(forRow[0].acceptance_ids).toContain('BP-ATTENDANCE-POLICY-AC-001');
  });

  it('publish depends on draft, commit on open and correction on commit, translated to binding ids', () => {
    expect(
      registry.definitions.get(policies.createDraft)!.dependencies,
    ).toEqual([]);
    expect(registry.definitions.get(policies.publish)!.dependencies).toEqual([
      'backend:POST /api/v1/attendance/policies',
    ]);
    expect(registry.definitions.get(sessions.open)!.dependencies).toEqual([]);
    expect(registry.definitions.get(commits.commit)!.dependencies).toEqual([
      'backend:POST /api/v1/attendance/configured-sessions',
    ]);
    expect(registry.definitions.get(corrections.correct)!.dependencies).toEqual(
      ['backend:POST /api/v1/attendance/configured-sessions/:id/commits'],
    );
  });

  it.each(NOT_MAPPED)(
    '%s is NOT_MAPPED: no typed entry names it',
    (requirement) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.requirement_id === requirement,
        ),
      ).toEqual([]);
    },
  );

  it('OPEN-2: no two entries share a route; the two role-label projection reads stay undeclared', () => {
    const bindings = ROWS.map((r) => r.binding);
    expect(new Set(bindings).size).toBe(bindings.length);
    for (const handler of [
      projections.learnerCourses,
      projections.rosterLearners,
    ]) {
      expect(registry.definitions.has(handler)).toBe(false);
    }
    expect(registry.definitions.size).toBe(ROWS.length);
  });
});
