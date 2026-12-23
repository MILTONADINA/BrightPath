/**
 * The platform operations catalogue entries (feature 39 FR-007/FR-008): one per
 * school route, each complete by the catalogue's own validation, none admitted.
 */
import 'reflect-metadata';
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { KcseResultsController } from '../../analytics/governed-kcse-results.controller';
import { authenticationClassEntryFindings } from '../../common/release-operation-authentication-class.helper';
import {
  gateOperation,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { EvidenceHoldsController } from '../../files/usage/governed-evidence-holds.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { releaseLists } from '../release-catalogue-excluded-family.helper';
import { PLATFORM_OPS_ENTRIES } from './platform-ops.entries';

function bindingsOf(controller: Type<object>): string[] {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler: unknown = Reflect.get(prototype, name);
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof method !== 'number') return [];
    const path =
      `/api/v1/${base}/${String(Reflect.getMetadata(PATH_METADATA, handler))}`
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
    return [`${RequestMethod[method]} ${path}`];
  });
}

const ids = PLATFORM_OPS_ENTRIES.map((entry) => entry.catalogue_operation_id);

it('holds one entry for every school route and no other', () => {
  const routes = [EvidenceHoldsController, KcseResultsController]
    .flatMap(bindingsOf)
    .sort();
  expect(routes).toHaveLength(6);
  expect(PLATFORM_OPS_ENTRIES.map((entry) => entry.binding).sort()).toEqual(
    routes,
  );
  expect(new Set(ids).size).toBe(ids.length);
});

it('passes the catalogue own validation for every entry', () => {
  expect(
    PLATFORM_OPS_ENTRIES.flatMap((entry) => [
      ...validateCatalogueEntry(entry),
      ...authenticationClassEntryFindings(entry),
    ]),
  ).toEqual([]);
});

it('carries a requirement id that no release list admits', () => {
  const { requirementIds, operationIds } = releaseLists();
  expect(
    PLATFORM_OPS_ENTRIES.filter(
      (entry) =>
        requirementIds.has(entry.requirement_id) ||
        operationIds.has(entry.catalogue_operation_id),
    ),
  ).toEqual([]);
});

it('admits nothing: each entry is refused until a manifest names it', () => {
  const catalogue = new Map(
    RELEASE_CATALOGUE_ENTRIES.map((entry) => [entry.binding, entry]),
  );
  for (const entry of PLATFORM_OPS_ENTRIES)
    expect(
      gateOperation({
        binding: entry.binding,
        catalogue,
        admitted: new Set<string>(),
      }),
    ).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
    });
});

it('is what the shared catalogue holds for these routes', () => {
  const bindings = new Set(PLATFORM_OPS_ENTRIES.map((entry) => entry.binding));
  const shared = RELEASE_CATALOGUE_ENTRIES.filter(
    (entry) =>
      bindings.has(entry.binding) || ids.includes(entry.catalogue_operation_id),
  );
  expect(shared).toEqual(PLATFORM_OPS_ENTRIES);
  expect(shared).toHaveLength(6);
});
