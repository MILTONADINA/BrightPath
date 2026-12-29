import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { DURABLE_MUTATION_KEY } from '../../common/durable-process/durable-mutation.decorator';
import { generatePractice } from '../../release-authority/testing/practice-generated-root.fixtures';
import type { ProfileManifestBody } from '../../release-authority/release-authority.types';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { APPROVER_NOMINATION_CATALOGUE_ENTRIES as ROWS } from './approver-nominations.entries';

/** feature-30 FR-039: catalogued DISABLED, one row per mounted route. */
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const handlers = ['list', 'name', 'withdraw'] as const;
const handler = (name: string): object => {
  const found: unknown = Reflect.get(
    ApproverNominationsController.prototype,
    name,
  );
  if (typeof found !== 'function') throw new Error(`no handler ${name}`);
  return found;
};
function bindingOf(name: string): string {
  const prefix: string = Reflect.getMetadata(
    PATH_METADATA,
    ApproverNominationsController,
  );
  const path: string = Reflect.getMetadata(PATH_METADATA, handler(name));
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler(name));
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the approver naming catalogue rows (FR-039)', () => {
  it('holds one row for every route of the controller, and no other', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(handlers.map(bindingOf));
    expect(
      Object.getOwnPropertyNames(ApproverNominationsController.prototype),
    ).toEqual(['constructor', ...handlers]);
  });

  it('uses the durable mutation id of each write as its row id', () => {
    for (const [index, name] of handlers.entries()) {
      const declared: unknown = Reflect.getMetadata(
        DURABLE_MUTATION_KEY,
        handler(name),
      );
      expect(declared).toEqual(
        name === 'list'
          ? undefined
          : expect.objectContaining({ catalogueOperationId: ids[index] }),
      );
    }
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

  it('claims a requirement that no release list of the profile names', () => {
    const profile = readFileSync(
      join(
        __dirname,
        '../../../test/fixtures/canonical-mount/docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
      ),
      'utf8',
    );
    // Lists A (enabled), B (owner candidates) and C (disabled).
    const lists = profile.slice(
      profile.indexOf('### A.'),
      profile.indexOf('### Control prerequisites'),
    );
    expect(lists).toContain('BP-GRANT-ISSUE-001');
    expect(lists).toContain('BP-GRANT-NARROW-001');
    for (const row of ROWS) expect(lists).not.toContain(row.requirement_id);
  });

  it('is enabled by neither practice v4 release profile', () => {
    const practice = generatePractice(
      'practice-approver-rows',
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
    for (const row of ROWS)
      expect(enabled).not.toContain(`backend:${row.binding}`);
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
