/**
 * features/feature-24, SV-5: the school list of published schema choices has
 * one disabled catalogue row under a pending requirement id.
 */
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { LocalePolicySchoolVariantsController } from '../locale-policy/locale-policy-school-variants.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { SchoolInstitutionTypeController } from '../tenancy-lifecycle/school-institution-type.controller';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const ROUTES = [
  [
    'locale.schema_variant.in_force_list',
    LocalePolicySchoolVariantsController,
    'list',
  ],
  [
    'school.institution_type.list',
    SchoolInstitutionTypeController,
    'list',
  ],
  [
    'school.institution_type.pick',
    SchoolInstitutionTypeController,
    'pick',
  ],
] as const;

function bindingOf(
  controller: { prototype: object; name: string },
  name: string,
): string {
  const handler = Reflect.get(controller.prototype, name) as object;
  const prefix = Reflect.getMetadata(PATH_METADATA, controller) as string;
  const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
  const method = Reflect.getMetadata(METHOD_METADATA, handler) as number;
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

const rowOf = (id: string) =>
  RELEASE_CATALOGUE_ENTRIES.filter((e) => e.catalogue_operation_id === id);

describe('schema variant and school type catalogue rows (SV-5, SV-10)', () => {
  it.each(ROUTES)('%s is the one row of its route', (id, controller, name) => {
    const binding = bindingOf(controller, name);
    const rows = rowOf(id);
    expect(rows).toHaveLength(1);
    expect(rows[0].binding).toBe(binding);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) => e.binding === binding),
    ).toHaveLength(1);
    expect(rows.flatMap(validateCatalogueEntry)).toEqual([]);
  });

  it.each(ROUTES)('%s is refused while no manifest admits it', (id) => {
    const [row] = rowOf(id);
    expect(row?.boot_rule).toBeUndefined();
    expect(
      decideCatalogueGate({
        binding: row?.binding ?? '',
        index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
        admitted: new Set<string>(),
      }),
    ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });

  it('cites a pending requirement id of its own', () => {
    expect(rowOf(ROUTES[0][0])[0]?.requirement_id).toBe(
      'BP-SCHEMA-VARIANT-LIST-001',
    );
  });
});
