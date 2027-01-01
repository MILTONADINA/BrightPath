import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { InstitutionRulesAccreditorsController } from '../../institution-rules/institution-rules-accreditors.controller';
import { InstitutionRulesDraftEndingsController } from '../../institution-rules/institution-rules-draft-endings.controller';
import { InstitutionRulesDraftListsController } from '../../institution-rules/institution-rules-draft-lists.controller';
import { InstitutionRulesDraftPublicationsController } from '../../institution-rules/institution-rules-draft-publications.controller';
import { InstitutionRulesDraftsController } from '../../institution-rules/institution-rules-drafts.controller';
import { InstitutionRulesProgrammesController } from '../../institution-rules/institution-rules-programmes.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { J160_AUTHORITY_DATA_CATALOGUE_ENTRIES as ROWS } from './j160-authority-data.entries';

/** J160-AUTHORITY-DATA: catalogued DISABLED, one row per route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const routes = (controller: { name: string; prototype: object }): string[] => {
  const prefix = Reflect.getMetadata(PATH_METADATA, controller) as string;
  return Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => {
      const handler = Reflect.get(controller.prototype, name) as object;
      const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
      const method = Reflect.getMetadata(
        METHOD_METADATA,
        handler,
      ) as RequestMethod;
      return `${RequestMethod[method]} ${`/api/v1/${prefix}/${path}`.replace(/\/{2,}/g, '/')}`;
    });
};

describe('the authority rules screen catalogue rows (J160-AUTHORITY-DATA)', () => {
  it('holds a row for every draft and publication route', () => {
    const written = [
      ...routes(InstitutionRulesDraftsController),
      ...routes(InstitutionRulesDraftListsController),
      ...routes(InstitutionRulesDraftPublicationsController),
      ...routes(InstitutionRulesDraftEndingsController),
    ];
    expect(written).toHaveLength(13);
    const bindings = ROWS.map((row) => row.binding);
    expect(written.filter((route) => !bindings.includes(route))).toEqual([]);
  });

  it('holds a row for every version read the screen calls', () => {
    const served = [
      ...routes(InstitutionRulesAccreditorsController),
      ...routes(InstitutionRulesProgrammesController),
    ];
    for (const read of [
      'GET /api/v1/tvet/regulator-authority-versions',
      'GET /api/v1/tvet/accreditor-vocabulary-versions',
      'GET /api/v1/tvet/programmes/:id/certification-rule-versions',
      'GET /api/v1/university/programmes/:id/curriculum-rule-versions',
    ]) {
      expect(served).toContain(read);
      expect(ROWS.map((row) => row.binding)).toContain(read);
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
});
