/**
 * Every route this group added has exactly one complete catalogue entry. An
 * entry admits and enables nothing: that takes an activated manifest.
 */
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { OperatorDraftsController } from '../../cohort-profiles/operator-drafts.controller';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { AUTHORITY_SOURCES_CATALOGUE_ENTRIES } from './authority-sources.entries';

// A handler with no route decorator is not mounted, so it is not a route.
const routes = Object.getOwnPropertyNames(OperatorDraftsController.prototype)
  .filter((name) => name !== 'constructor')
  .flatMap((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      OperatorDraftsController.prototype,
      name,
    )?.value;
    if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    const path: unknown = Reflect.getMetadata(PATH_METADATA, handler);
    if (method === undefined) return [];
    return [`${RequestMethod[Number(method)]} /api/v1/${String(path)}`];
  });

describe('authority-sources catalogue entries', () => {
  it('map exactly the routes this group added', () => {
    expect(routes).toHaveLength(3);
    expect(
      AUTHORITY_SOURCES_CATALOGUE_ENTRIES.map((e) => e.binding).sort(),
    ).toEqual([...routes].sort());
  });

  // Release roots enable the first-school list's requirements and nothing else
  // of these: serving a draft route is an owner act.
  it('are enabled by no release root: none cites a first-school list requirement', () => {
    const listed = new Set<string>(LIST_A_OPERATION_IDS);
    const ids = new Set(
      AUTHORITY_SOURCES_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id),
    );
    const catalogued = RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      ids.has(e.catalogue_operation_id),
    );
    expect(catalogued).toHaveLength(3);
    expect(
      [...catalogued, ...AUTHORITY_SOURCES_CATALOGUE_ENTRIES]
        .filter((e) => listed.has(e.requirement_id))
        .map((e) => e.catalogue_operation_id),
    ).toEqual([]);
  });

  it('are complete, unique and collide with nothing already catalogued', () => {
    expect(
      AUTHORITY_SOURCES_CATALOGUE_ENTRIES.flatMap(validateCatalogueEntry),
    ).toEqual([]);
    // The same whether or not the fragment is connected yet: an identical
    // entry is this one, any other with its id or route is a collision.
    const own = new Set(
      AUTHORITY_SOURCES_CATALOGUE_ENTRIES.map((e) => JSON.stringify(e)),
    );
    const all = [
      ...RELEASE_CATALOGUE_ENTRIES.filter((e) => !own.has(JSON.stringify(e))),
      ...AUTHORITY_SOURCES_CATALOGUE_ENTRIES,
    ];
    const ids = new Set(
      AUTHORITY_SOURCES_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id),
    );
    const mine = validateCatalogue(
      all,
      all.map((e) => ({
        binding: e.binding,
        artifact_member: e.artifact_member,
      })),
      ['backend'],
    ).findings.filter(
      (finding) => ids.has(finding.subject) || routes.includes(finding.subject),
    );
    expect(mine).toEqual([]);
  });
});
