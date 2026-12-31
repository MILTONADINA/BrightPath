/**
 * Wave f release catalogue fragment: one typed entry per route the wave adds,
 * and none of them admitted. A release runtime refuses every one.
 */
import 'reflect-metadata';
import {
  gateOperation,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../../common/testing/app-module-routes.spec-helper';
import { LmsAccessGrantsModule } from '../../lms/access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from '../../lms/evidence/lms-evidence.module';
import { LmsGovernanceModule } from '../../lms/governance/lms-governance.module';
import { LmsGovernedRecordsModule } from '../../lms/governed-records/lms-governed-records.module';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_F_ENTRIES } from './wave-f.entries';

const own = new Set(WAVE_F_ENTRIES.map((entry) => entry.binding));
const others = RELEASE_CATALOGUE_ENTRIES.filter(
  (entry) => !own.has(entry.binding),
);
const catalogued = new Set(others.map((entry) => entry.binding));
const waveRoutes = [
  ...new Set(
    [
      LmsGovernanceModule,
      LmsAccessGrantsModule,
      LmsEvidenceModule,
      LmsGovernedRecordsModule,
    ]
      .flatMap((module) => compiledRoutesOf(module))
      .map((route) => route.binding)
      .filter((binding) => !catalogued.has(binding)),
  ),
].sort();

describe('wave f release catalogue fragment', () => {
  it('types exactly the routes the wave adds', () => {
    expect([...own].sort()).toEqual(waveRoutes);
  });

  // The catalogue holds a literal copy: its build check cannot follow imports.
  it('the catalogue copy equals the fragment', () => {
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((entry) => own.has(entry.binding)),
    ).toEqual(WAVE_F_ENTRIES);
  });

  it('gives each route its own id that no other entry uses', () => {
    const ids = WAVE_F_ENTRIES.map((entry) => entry.catalogue_operation_id);
    expect(new Set(ids).size).toBe(WAVE_F_ENTRIES.length);
    const taken = new Set(others.map((e) => e.catalogue_operation_id));
    expect(ids.filter((id) => taken.has(id))).toEqual([]);
  });

  it.each(WAVE_F_ENTRIES.map((entry) => [entry.binding, entry]))(
    '%s is complete and refused without a manifest',
    (binding, entry) => {
      expect(validateCatalogueEntry(entry)).toEqual([]);
      // As every existing platform operator operation: the execution registry
      // runs a CONTROL_PLANE entry only by exact id, never as a user's call.
      expect(entry.authentication_class).toBe(
        entry.scope_kind === 'CONTROL_PLANE' ? 'CONTROL_PLANE' : 'USER',
      );
      expect(
        gateOperation({
          binding,
          catalogue: new Map([[binding, entry]]),
          admitted: new Set(),
        }),
      ).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    },
  );
});
