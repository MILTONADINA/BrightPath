import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { SchoolArchiveController } from '../tenancy-lifecycle/school-archive.controller';
import { SchoolCreateController } from '../tenancy-lifecycle/school-create.controller';
import { SchoolMoveController } from '../tenancy-lifecycle/school-move.controller';
import { SchoolRenameController } from '../tenancy-lifecycle/school-rename.controller';
import { StaffTransferController } from '../tenancy-lifecycle/staff-transfer.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** feature-36 CR-AC1 to CR-AC3: one DISABLED row per school topology route. */
jest.setTimeout(120_000);

function bindingOf(controller: Type, name: string): string {
  const handler: unknown = Reflect.get(controller.prototype as object, name);
  if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
  const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
  const path: string = Reflect.getMetadata(PATH_METADATA, handler);
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

const ROUTES: ReadonlyArray<readonly [Type, string, string, string]> = [
  [
    SchoolCreateController,
    'create',
    'organization.school.create',
    'BP-SCHOOL-PAIR-OPEN-001',
  ],
  [
    SchoolArchiveController,
    'archive',
    'organization.school.archive',
    'BP-SCHOOL-LEAF-RETIRE-001',
  ],
  [
    SchoolMoveController,
    'move',
    'organization.school.move',
    'BP-SCHOOL-LEAF-REPARENT-001',
  ],
  [
    SchoolRenameController,
    'rename',
    'organization.school.rename',
    'BP-SCHOOL-NAME-APPEND-001',
  ],
  [
    StaffTransferController,
    'transfer',
    'organization.staff_transfer.create',
    'BP-STAFF-LEAF-REASSIGN-001',
  ],
  [
    SchoolMoveController,
    'topology',
    'organization.school_topology.read',
    'BP-SCHOOL-TOPOLOGY-READ-001',
  ],
];

describe.each(ROUTES)(
  'school topology catalogue row %p.%s',
  (controller, name, id, requirement) => {
    const binding = bindingOf(controller, name);
    const rows = RELEASE_CATALOGUE_ENTRIES.filter(
      (row) => row.binding === binding || row.catalogue_operation_id === id,
    );

    it('CR-AC1 lists the mounted route in exactly one valid row', () => {
      expect(rows.map((r) => [r.catalogue_operation_id, r.binding])).toEqual([
        [id, binding],
      ]);
      expect(rows.flatMap(validateCatalogueEntry)).toEqual([]);
    });

    it('CR-AC2 refuses it as listed and not admitted', () => {
      expect(
        decideCatalogueGate({
          binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set<string>(),
        }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    });

    it('CR-AC3 cites its own pending requirement and has no boot rule', () => {
      expect(rows.map((r) => [r.requirement_id, r.boot_rule])).toEqual([
        [requirement, undefined],
      ]);
    });
  },
);
