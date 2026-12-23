import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod, type Type } from '@nestjs/common';
import { releaseRuntimeVerdict } from '../../communication/audiences/comm-route.spec-helper';
import { PlatformDutyRulesController } from '../../auth/duty-conflicts/duty-rules-platform.controller';
import { SchoolDutyRulesController } from '../../auth/duty-conflicts/duty-rules-school.controller';
import { CohortMembershipsController } from '../../cohort-profiles/cohort-memberships.controller';
import { ProfileCellsController } from '../../cohort-profiles/profile-cells.controller';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { CommAudienceController } from '../../communication/audiences/comm-audience.controller';
import { CommQuietHoursPolicyController } from '../../communication/quiet-hours-policy/comm-quiet-hours-policy.controller';
import { ReleaseEvidenceController } from '../../security/release-evidence/release-evidence.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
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
      mounted()
        .map((route) => route.binding)
        .sort(),
    );
    expect(mounted()).toHaveLength(26);
  });

  it('marks every row disabled', () => {
    expect(WAVE_D_CATALOGUE_ENTRIES.map((e) => e.deny_only)).toEqual(
      Array(WAVE_D_CATALOGUE_ENTRIES.length).fill(true),
    );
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

  it('admits no wave route in a release runtime', async () => {
    for (const { controller, name } of mounted()) {
      const handler: () => unknown = Reflect.get(controller.prototype, name);
      await expect(
        releaseRuntimeVerdict(controller, handler),
      ).rejects.toMatchObject({
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
    }
  });
});
