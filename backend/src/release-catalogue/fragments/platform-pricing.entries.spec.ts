import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { PriceListController } from '../../platform-pricing/price-list.controller';
import { SchoolOfferController } from '../../platform-pricing/school-offer.controller';
import { generatePractice } from '../../release-authority/testing/practice-generated-root.fixtures';
import type { ProfileManifestBody } from '../../release-authority/release-authority.types';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { PLATFORM_PRICING_CATALOGUE_ENTRIES as ROWS } from './platform-pricing.entries';

/** feature-36 FR-031/FR-034: catalogued DISABLED, one row per mounted route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const controllers = [PriceListController, SchoolOfferController] as const;

function bindingsOf(controller: (typeof controllers)[number]): string[] {
  const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
  return Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => {
      const handler = Reflect.get(controller.prototype, name) as object;
      const path: string = Reflect.getMetadata(PATH_METADATA, handler);
      const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
      const route = path === '/' ? prefix : `${prefix}/${path}`;
      return `${RequestMethod[method]} /api/v1/${route}`;
    });
}

describe('the price list and school offer catalogue rows', () => {
  it('holds one row for every route of both controllers, and no other', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(
      controllers.flatMap(bindingsOf),
    );
  });

  it('gives no row a way to be served without a signed manifest', () => {
    expect(ROWS).toHaveLength(6);
    for (const row of ROWS) {
      expect(row.boot_rule).toBeUndefined();
      expect(row.boot_route_kind).toBeUndefined();
      expect(row.control_plane).toBeUndefined();
      expect(row.scheduled_control_plane).toBeUndefined();
      expect(row.dependencies).toEqual([]);
      expect(row.gates).toContain('manifest-admission');
    }
  });

  it('cites a requirement the release lists do not name, so no root enables it', () => {
    expect(ROWS.map((row) => row.requirement_id)).toEqual([
      'BP-PRICING-LIST-001',
      'BP-PRICING-READ-001',
      'BP-PRICING-DRAFT-001',
      'BP-PRICING-APPROVE-001',
      'BP-SCHOOL-OFFER-DRAFT-001',
      'BP-SCHOOL-OFFER-APPROVE-001',
    ]);
    for (const row of ROWS)
      expect(LIST_A_OPERATION_IDS).not.toContain(row.requirement_id);
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    expect(ids.filter((id) => reachable.has(id))).toEqual([]);
  });

  it('is enabled by neither practice v4 release profile', () => {
    const practice = generatePractice(
      'practice-pricing-rows',
      'practice-local',
      'v4',
      true,
      [],
    );
    const enabled = [
      'publication-profile.signed.json',
      'school-profile.signed.json',
    ].flatMap(
      (file): string[] =>
        (
          JSON.parse(readFileSync(join(practice.dir, file), 'utf8')) as {
            body: ProfileManifestBody;
          }
        ).body.enabled_operations,
    );
    expect(enabled.length).toBeGreaterThan(0);
    expect(ROWS).toHaveLength(6);
    for (const row of ROWS)
      expect(enabled).not.toContain(`backend:${row.binding}`);
  });

  // Dev's ruling (CTO 2026-12-31): no release may run these rows yet.
  it('refuses every row, even when a manifest admits its id', () => {
    expect(ROWS).toHaveLength(6);
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding, catalogue_operation_id: id } of ROWS) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set([id]) }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
    }
  });

  it('passes the entry validator row by row', () => {
    expect(ROWS).toHaveLength(6);
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
  });

  it('is the same, row for row, in the catalogue the release reads', () => {
    expect(ROWS).toHaveLength(6);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((row) =>
        ids.includes(row.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
  });

  it('collides with no other catalogue row in id or binding', () => {
    expect(ROWS).toHaveLength(6);
    for (const row of ROWS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) =>
            other.catalogue_operation_id === row.catalogue_operation_id ||
            other.binding === row.binding,
        ),
      ).toHaveLength(1);
  });
});
