import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { DURABLE_MUTATION_KEY } from '../../common/durable-process/durable-mutation.decorator';
import { ELEVATION_PURPOSE_ROUTES } from '../../auth/web-credentials/elevation-purpose-routes';
import { SchoolCapabilityGrantsController } from '../../school-capability-grants/school-capability-grants.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { SCHOOL_CAPABILITY_GRANT_CATALOGUE_ENTRIES as ROWS } from './school-capability-grants.entries';

/** feature-30 FR-086: catalogued DISABLED, one row per mounted route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const handlers = ['grant', 'withdraw'] as const;
const handler = (name: string): object => {
  const found: unknown = Reflect.get(
    SchoolCapabilityGrantsController.prototype,
    name,
  );
  if (typeof found !== 'function') throw new Error(`no handler ${name}`);
  return found;
};
function bindingOf(name: string): string {
  const prefix: string = Reflect.getMetadata(
    PATH_METADATA,
    SchoolCapabilityGrantsController,
  );
  const path: string = Reflect.getMetadata(PATH_METADATA, handler(name));
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler(name));
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the school capability catalogue rows (FR-086)', () => {
  it('holds one row for every route of the controller, and no other', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(handlers.map(bindingOf));
    expect(
      Object.getOwnPropertyNames(SchoolCapabilityGrantsController.prototype),
    ).toEqual(['constructor', ...handlers]);
  });

  it('uses the durable mutation id of each write as its row id', () => {
    for (const [index, name] of handlers.entries()) {
      expect(
        Reflect.getMetadata(DURABLE_MUTATION_KEY, handler(name)),
      ).toMatchObject({ catalogueOperationId: ids[index] });
    }
  });

  it('asks the role-grant step-up on both routes', () => {
    expect(ELEVATION_PURPOSE_ROUTES.SchoolCapabilityGrantsController).toEqual({
      grant: 'ROLE_GRANT',
      withdraw: 'ROLE_GRANT',
    });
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
