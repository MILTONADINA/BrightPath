import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { SchoolCapabilityReadsController } from '../../school-capability-grants/school-capability-reads.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { SCHOOL_CAPABILITY_READ_CATALOGUE_ENTRIES as ROWS } from './school-capability-reads.entries';

/** feature-30 FR-095 to FR-097: catalogued DISABLED, one row per route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const handlers = ['catalogue', 'grants', 'people'] as const;
function bindingOf(name: string): string {
  const handler: unknown = Reflect.get(
    SchoolCapabilityReadsController.prototype,
    name,
  );
  if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
  const prefix: string = Reflect.getMetadata(
    PATH_METADATA,
    SchoolCapabilityReadsController,
  );
  const path: string = Reflect.getMetadata(PATH_METADATA, handler);
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
  return `${RequestMethod[method]} /api/v1/${prefix}/${path}`;
}

describe('the named grant screen catalogue rows (FR-095 to FR-097)', () => {
  it('holds one row for every route of the controller, and no other', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(handlers.map(bindingOf));
    expect(
      Object.getOwnPropertyNames(SchoolCapabilityReadsController.prototype),
    ).toEqual(['constructor', ...handlers]);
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
});
