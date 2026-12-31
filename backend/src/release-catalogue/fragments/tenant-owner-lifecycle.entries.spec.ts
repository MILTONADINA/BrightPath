/**
 * Feature 36 FR-013 to FR-017a: each route of the tenant owner's schools and
 * transfer screen has one disabled catalogue row.
 */
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { SchoolArchiveController } from '../../tenancy-lifecycle/school-archive.controller';
import { SchoolCreateController } from '../../tenancy-lifecycle/school-create.controller';
import { SchoolMoveController } from '../../tenancy-lifecycle/school-move.controller';
import { SchoolRenameController } from '../../tenancy-lifecycle/school-rename.controller';
import { StaffTransferController } from '../../tenancy-lifecycle/staff-transfer.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { TENANT_OWNER_LIFECYCLE_CATALOGUE_ENTRIES as ROWS } from './tenant-owner-lifecycle.entries';

jest.setTimeout(120_000);

// A handler with no route decorator is not mounted, so it is not a route.
const routes = [
  SchoolCreateController,
  SchoolRenameController,
  SchoolArchiveController,
  SchoolMoveController,
  StaffTransferController,
].flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      controller.prototype,
      name,
    )?.value;
    if (name === 'constructor' || typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (method === undefined) return [];
    const prefix = String(Reflect.getMetadata(PATH_METADATA, controller));
    const path = String(Reflect.getMetadata(PATH_METADATA, handler));
    const route = path === '/' ? prefix : `${prefix}/${path}`;
    return [`${RequestMethod[Number(method)]} /api/v1/${route}`];
  }),
);

describe('the tenant owner lifecycle catalogue rows', () => {
  it('map exactly the routes of the five controllers', () => {
    expect(ROWS.map((row) => row.binding).sort()).toEqual([...routes].sort());
  });

  it('are the same rows in the shared entries file', () => {
    for (const row of ROWS) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (entry) =>
            entry.catalogue_operation_id === row.catalogue_operation_id ||
            entry.binding === row.binding,
        ),
      ).toEqual([row]);
    }
  });

  it('are valid rows that nothing serves without a signed manifest', () => {
    for (const row of ROWS) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(row.boot_rule).toBeUndefined();
      expect(row.control_plane).toBeUndefined();
      expect(row.gates).toContain('manifest-admission');
    }
  });
});
