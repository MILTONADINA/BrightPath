import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  TIMETABLE_CAPABILITY,
  TIMETABLE_CATALOGUE_OPERATION_ID,
  type TimetableCapability,
} from '../common/capabilities/timetable.capabilities';
import {
  gateOperation,
  indexCatalogue,
  revalidateAtEffectTime,
  validateCatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import { TIMETABLE_CAPABILITY_KEY } from '../timetable/timetable-capability.guard';
import { TimetableVersionDraftController } from '../timetable/timetable-version-draft.controller';
import { TimetableVersionExceptionController } from '../timetable/timetable-version-exception.controller';
import { TimetableVersionListController } from '../timetable/timetable-version-list.controller';
import { TimetableVersionPolicyController } from '../timetable/timetable-version-policy.controller';
import { TimetableVersionPublishController } from '../timetable/timetable-version-publish.controller';
import { TimetableVersionViewController } from '../timetable/timetable-version-view.controller';
import { TimetableVersionWithdrawController } from '../timetable/timetable-version-withdraw.controller';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Versioned-timetable operations (BP-TIMETABLE-*, BP-BLUEPRINT-0514|0515|0516).
 * The binding and capability of every route are read from the controllers'
 * own metadata, so a catalogue entry cannot name a route or requirement the
 * controller does not declare.
 */
const CONTROLLERS = [
  TimetableVersionDraftController,
  TimetableVersionListController,
  TimetableVersionPublishController,
  TimetableVersionViewController,
  TimetableVersionWithdrawController,
  TimetableVersionPolicyController,
  TimetableVersionExceptionController,
];

/** Effect/replay contracts remain unproved; neither binding may be admitted. */
const DEFERRED_BINDINGS = [
  'POST /api/v1/timetables/drafts/:id/validate',
  'PUT /api/v1/timetables/drafts/:id/entries',
];

const TIMETABLE_REQUIREMENTS = new Set<string>(
  Object.values(TIMETABLE_CATALOGUE_OPERATION_ID),
);

function isTimetableCapability(value: unknown): value is TimetableCapability {
  return Object.values(TIMETABLE_CAPABILITY).some(
    (capability) => capability === value,
  );
}

interface DiscoveredRoute {
  binding: string;
  requirement: string;
}

function discoverRoutes(): DiscoveredRoute[] {
  const routes: DiscoveredRoute[] = [];
  for (const controller of CONTROLLERS) {
    const base: string = Reflect.getMetadata(PATH_METADATA, controller);
    const classCapability: unknown = Reflect.getMetadata(
      TIMETABLE_CAPABILITY_KEY,
      controller,
    );
    for (const key of Reflect.ownKeys(controller.prototype)) {
      if (typeof key !== 'string' || key === 'constructor') continue;
      const handler: unknown = Reflect.get(controller.prototype, key);
      if (typeof handler !== 'function') continue;
      const verb: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
      if (typeof verb !== 'number') continue;
      const path: string = Reflect.getMetadata(PATH_METADATA, handler);
      const methodCapability: unknown = Reflect.getMetadata(
        TIMETABLE_CAPABILITY_KEY,
        handler,
      );
      const capability = methodCapability ?? classCapability;
      if (!isTimetableCapability(capability)) {
        throw new Error(`undeclared timetable capability on ${key}`);
      }
      const requirement = TIMETABLE_CATALOGUE_OPERATION_ID[capability];
      const suffix = path === '/' ? '' : `/${path}`;
      routes.push({
        binding: `${RequestMethod[verb]} /api/v1/${base}${suffix}`,
        requirement,
      });
    }
  }
  return routes;
}

describe('versioned timetable catalogue: every route is classified or explicitly deferred', () => {
  const routes = discoverRoutes();
  const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
    TIMETABLE_REQUIREMENTS.has(entry.requirement_id),
  );

  it('discovers every declared versioned-timetable route from the controllers', () => {
    expect(routes).toHaveLength(entries.length + DEFERRED_BINDINGS.length);
    expect(new Set(routes.map((r) => r.binding)).size).toBe(routes.length);
  });

  it('classifies every discovered route except the explicitly deferred bindings', () => {
    const classified = new Set(entries.map((entry) => entry.binding));
    const unclassified = routes
      .map((r) => r.binding)
      .filter((binding) => !classified.has(binding))
      .sort();
    expect(unclassified).toEqual([...DEFERRED_BINDINGS].sort());
    for (const binding of DEFERRED_BINDINGS) {
      expect(entries.map((e) => e.binding)).not.toContain(binding);
    }
  });

  it('binds each entry to the requirement its controller capability declares', () => {
    expect(entries).toHaveLength(13);
    for (const entry of entries) {
      const route = routes.find((r) => r.binding === entry.binding);
      expect(route).toBeDefined();
      expect(entry.requirement_id).toBe(route?.requirement);
    }
  });

  it('gives each entry a complete, valid authorization contract', () => {
    expect(entries).toHaveLength(13);
    for (const entry of entries) {
      expect(validateCatalogueEntry(entry)).toEqual([]);
    }
  });

  it('covers each of the seven capabilities with at least one entry', () => {
    expect(entries).toHaveLength(13);
    expect(Object.values(TIMETABLE_CAPABILITY)).toHaveLength(7);
    const covered = new Set(entries.map((e) => e.requirement_id));
    for (const capability of Object.values(TIMETABLE_CAPABILITY)) {
      expect(covered).toContain(TIMETABLE_CATALOGUE_OPERATION_ID[capability]);
    }
  });

  it('FR-007/FR-009 declares school-resource scope, capability gates and bounded intent effects', () => {
    expect(entries).toHaveLength(13);
    for (const entry of entries) {
      expect(entry).toMatchObject({
        operation_class: 'BUSINESS_HTTP',
        authentication_class: 'USER',
        scope_kind: 'TENANT_SCHOOL_RESOURCE',
        data_class: 'TENANT_ACADEMIC_RECORD',
        effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      });
      expect(entry.gates).toEqual(
        expect.arrayContaining([
          'supabase-session',
          'school-role-scope',
          'timetable-capability',
          'tenant-school-predicate',
          'manifest-admission',
        ]),
      );
      if (entry.binding.startsWith('GET ')) {
        expect(entry.effect_class).toBe('NONE');
        expect(entry.idempotency).toBe('NONE');
      } else {
        expect(entry.idempotency).toBe('INTENT_ID');
        expect(entry.gates).toContain('intent-idempotency');
        if (entry.effect_class === 'BOUNDED_GRAPH') {
          expect(entry.effect_class).toBe('BOUNDED_GRAPH');
          expect(entry.effect_bound).toBe(500);
        } else {
          expect(entry.effect_class).toBe('ZERO_OR_ONE');
        }
      }
    }
  });

  it('FR-008 registration never admits an operation or its deferred neighbour', () => {
    expect(entries).toHaveLength(13);
    const catalogue = indexCatalogue(RELEASE_CATALOGUE_ENTRIES);
    const allIds = entries.map((entry) => entry.catalogue_operation_id);
    for (const entry of entries) {
      expect(
        gateOperation({
          binding: entry.binding,
          catalogue,
          admitted: new Set(
            allIds.filter((id) => id !== entry.catalogue_operation_id),
          ),
        }),
      ).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
      expect(
        gateOperation({
          binding: entry.binding,
          catalogue,
          admitted: new Set([entry.catalogue_operation_id]),
        }),
      ).toEqual({
        allow: true,
        catalogue_operation_id: entry.catalogue_operation_id,
      });
    }
    for (const binding of DEFERRED_BINDINGS) {
      expect(
        gateOperation({ binding, catalogue, admitted: new Set(allIds) }),
      ).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'UNLISTED_BINDING',
      });
    }
  });

  it('FR-009 revoked entitlement, relationship or profile denies every timetable effect', () => {
    expect(entries).toHaveLength(13);
    for (const entry of entries) {
      for (const failed of [
        'ENTITLEMENT',
        'RELATIONSHIP',
        'PROFILE',
      ] as const) {
        expect(
          revalidateAtEffectTime(entry, {
            entitlement_valid: failed !== 'ENTITLEMENT',
            relationship_valid: failed !== 'RELATIONSHIP',
            profile_valid: failed !== 'PROFILE',
            provider_gate_open: true,
            effect_initiated: false,
          }),
        ).toEqual({ decision: 'DENY_BEFORE_EFFECT', failed: [failed] });
      }
    }
  });
});
