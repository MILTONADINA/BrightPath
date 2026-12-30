import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { EnrolmentMembershipListController } from '../../enrolment-create/enrolment-membership-list.controller';
import { EnrolmentPolicyController } from '../../enrolment-create/enrolment-policy.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { ENROLMENT_READ_CATALOGUE_ENTRIES as ROWS } from './enrolment-reads.entries';

/** feature-31 FR-041/FR-042: one row per new read route, never self-admitting. */
jest.setTimeout(120_000);

function bindingOf(controller: new (...args: never[]) => object, name: string) {
  const handler: unknown = Reflect.get(controller.prototype, name);
  if (typeof handler !== 'function') throw new Error(`no handler ${name}`);
  const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
  const path: string = Reflect.getMetadata(PATH_METADATA, handler);
  const method: number = Reflect.getMetadata(METHOD_METADATA, handler);
  const route = path === '/' ? prefix : `${prefix}/${path}`;
  return `${RequestMethod[method]} /api/v1/${route}`;
}

describe('the enrolment read catalogue rows (FR-041, FR-042)', () => {
  it('binds each row to the route its controller mounts', () => {
    expect(ROWS.map((row) => row.binding)).toEqual([
      bindingOf(EnrolmentPolicyController, 'published'),
      bindingOf(EnrolmentMembershipListController, 'list'),
    ]);
  });

  it('is the same row in the shared entries file', () => {
    for (const row of ROWS) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (entry) =>
            entry.catalogue_operation_id === row.catalogue_operation_id,
        ),
      ).toEqual([row]);
    }
  });

  it('is a valid read that no row serves without a signed manifest', () => {
    for (const row of ROWS) {
      expect(validateCatalogueEntry(row)).toEqual([]);
      expect(row.effect_class).toBe('NONE');
      expect(row.boot_rule).toBeUndefined();
      expect(row.control_plane).toBeUndefined();
      expect(row.gates).toContain('manifest-admission');
    }
  });
});
