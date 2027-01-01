import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  RequestMethod,
  ServiceUnavailableException,
  type Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { PlatformDutyRulesController } from '../../auth/duty-conflicts/duty-rules-platform.controller';
import { SchoolDutyRulesController } from '../../auth/duty-conflicts/duty-rules-school.controller';
import { CohortMembershipsController } from '../../cohort-profiles/cohort-memberships.controller';
import { ProfileCellsController } from '../../cohort-profiles/profile-cells.controller';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { CommAudienceController } from '../../communication/audiences/comm-audience.controller';
import { CommQuietHoursPolicyController } from '../../communication/quiet-hours-policy/comm-quiet-hours-policy.controller';
import { ReleaseEvidenceController } from '../../security/release-evidence/release-evidence.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { WAVE_D_CATALOGUE_ENTRIES } from './wave-d.entries';

const CONTROLLERS: readonly Type<object>[] = [
  PlatformDutyRulesController,
  SchoolDutyRulesController,
  ReleaseEvidenceController,
  ProfileCellsController,
  CohortMembershipsController,
  CommAudienceController,
  CommQuietHoursPolicyController,
];

/** Every route the wave's controllers mount, as the catalogue spells a binding. */
function mounted(): {
  binding: string;
  controller: Type<object>;
  name: string;
}[] {
  return CONTROLLERS.flatMap((controller) => {
    const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
    return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
      const handler: unknown = Reflect.get(controller.prototype, name);
      if (name === 'constructor' || typeof handler !== 'function') return [];
      const path: string | undefined = Reflect.getMetadata(
        PATH_METADATA,
        handler,
      );
      if (path === undefined) return [];
      const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
      const route = path === '/' ? prefix : `${prefix}/${path}`;
      const binding = `${RequestMethod[method]} /api/v1/${route}`;
      return [{ binding, controller, name }];
    });
  });
}

const ids = WAVE_D_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id);

describe('wave d catalogue rows', () => {
  it('holds one row for every route the wave mounts, and no other', () => {
    expect(WAVE_D_CATALOGUE_ENTRIES.map((e) => e.binding).sort()).toEqual(
      [
        ...mounted().map((route) => route.binding),
        // Feature 80: the summary read is mounted by the keys controller.
        'GET /api/v1/security/release-evidence',
      ].sort(),
    );
    expect(mounted()).toHaveLength(29);
  });

  it('gives no row a way to be served without a signed manifest', () => {
    for (const entry of WAVE_D_CATALOGUE_ENTRIES) {
      expect(entry.boot_rule).toBeUndefined();
      expect(entry.boot_route_kind).toBeUndefined();
      expect(entry.control_plane).toBeUndefined();
      expect(entry.scheduled_control_plane).toBeUndefined();
      // A platform row is refused outright; a school row waits for a manifest.
      expect(entry.deny_only).toBe(
        entry.scope_kind === 'CONTROL_PLANE' ? true : undefined,
      );
      expect(entry.gates).toContain('manifest-admission');
    }
  });

  it('claims no requirement of the first release (list A)', () => {
    const listA = new Set<string>(LIST_A_OPERATION_IDS);
    expect(
      WAVE_D_CATALOGUE_ENTRIES.filter((e) => listA.has(e.requirement_id)).map(
        (e) => e.catalogue_operation_id,
      ),
    ).toEqual([]);
  });

  it('names a second actor only where another person’s draft is decided', () => {
    const deciding = WAVE_D_CATALOGUE_ENTRIES.filter((e) =>
      /\.(approve|publish|sign)$/.test(e.catalogue_operation_id),
    );
    expect(deciding).toHaveLength(8);
    for (const entry of WAVE_D_CATALOGUE_ENTRIES) {
      expect([
        entry.catalogue_operation_id,
        /differs|never the drafter/.test(entry.duty_separation),
      ]).toEqual([entry.catalogue_operation_id, deciding.includes(entry)]);
    }
  });

  it('refuses every row while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of WAVE_D_CATALOGUE_ENTRIES) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  it('passes the entry validator row by row', () => {
    expect(WAVE_D_CATALOGUE_ENTRIES.flatMap(validateCatalogueEntry)).toEqual(
      [],
    );
  });

  it('is the same, row for row, in the catalogue the release reads', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) =>
        ids.includes(e.catalogue_operation_id),
      ),
    ).toEqual(WAVE_D_CATALOGUE_ENTRIES);
  });

  it('collides with no other catalogue row in id or binding', () => {
    for (const entry of WAVE_D_CATALOGUE_ENTRIES) {
      const same = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) =>
          e.catalogue_operation_id === entry.catalogue_operation_id ||
          e.binding === entry.binding,
      );
      expect(same.length).toBeLessThanOrEqual(1);
    }
  });

  it('admits no wave route in a release runtime', () => {
    // The first global guard of the app, with no admitter: the ADR-007 gate
    // that would replace it admits only an id a signed manifest names.
    const admission = new ReleaseAdmissionGuard(new Reflector());
    const nodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (const { controller, name } of mounted()) {
        const handler: () => unknown = Reflect.get(controller.prototype, name);
        expect(() =>
          admission.canActivate(
            new ExecutionContextHost([], controller, handler),
          ),
        ).toThrow(ServiceUnavailableException);
      }
    } finally {
      process.env.NODE_ENV = nodeEnv;
    }
  });
});
