import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { CohortSectionLinkController } from '../../enrolment-read/cohort-section-link.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { COHORT_SECTION_LINK_CATALOGUE_ENTRIES as ROWS } from './cohort-section-links.entries';

/** Feature 96 FR-013: catalogued DISABLED, one row per mounted route. */
const ids = ROWS.map((row) => row.catalogue_operation_id);
const handlers = ['draft', 'publish', 'list', 'sectionOptions'] as const;

function bindingOf(name: string): string {
  const found: unknown = Reflect.get(
    CohortSectionLinkController.prototype,
    name,
  );
  if (typeof found !== 'function') throw new Error(`no handler ${name}`);
  const prefix: string = Reflect.getMetadata(
    PATH_METADATA,
    CohortSectionLinkController,
  );
  const path: string = Reflect.getMetadata(PATH_METADATA, found);
  const method: number = Reflect.getMetadata(METHOD_METADATA, found);
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the cohort-to-section link catalogue rows (FR-013)', () => {
  it('holds one row for every route of the controller, and no other', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(handlers.map(bindingOf));
    expect(
      Object.getOwnPropertyNames(CohortSectionLinkController.prototype),
    ).toEqual(['constructor', 'sectionOptions', 'draft', 'publish', 'list']);
  });

  it('gives no row a way to be served without a signed manifest', () => {
    for (const row of ROWS) {
      expect(row.boot_rule).toBeUndefined();
      expect(row.boot_route_kind).toBeUndefined();
      expect(row.control_plane).toBeUndefined();
      expect(row.scheduled_control_plane).toBeUndefined();
      expect(row.deny_only).toBeUndefined();
      expect(row.gates).toContain('manifest-admission');
    }
  });

  it('refuses every row while no manifest admits its id', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of ROWS)
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('passes the entry validator row by row', () => {
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
  });

  it('is the same, row for row, in the catalogue the release reads', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((row) =>
        ids.includes(row.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
  });

  it('collides with no other catalogue row in id or binding', () => {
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
