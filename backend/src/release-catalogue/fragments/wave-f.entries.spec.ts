/**
 * Wave f release catalogue fragment: one typed entry per route the wave adds,
 * and none of them admitted. A release runtime refuses every one.
 */
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  gateOperation,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../../common/testing/app-module-routes.spec-helper';
import { TertiaryAttendanceModule } from '../../tertiary-attendance/tertiary-attendance.module';
import { WaveFWiringModule } from '../../wiring/wave-f.wiring.module';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_F_ENTRIES } from './wave-f.entries';

const BACKEND = join(__dirname, '../../..');
const unmappedBefore = new Set(
  readFileSync(join(BACKEND, 'release-catalogue-unmapped.baseline'), 'utf8')
    .split('\n')
    .filter(Boolean),
);
const own = new Set(WAVE_F_ENTRIES.map((entry) => entry.binding));
const others = RELEASE_CATALOGUE_ENTRIES.filter(
  (entry) => !own.has(entry.binding),
);
const catalogued = new Set(others.map((entry) => entry.binding));
// The capture routes were unmapped before the wave; it brings their store.
const captureRoutes = new Set(
  compiledRoutesOf(TertiaryAttendanceModule).map((route) => route.binding),
);
const waveRoutes = [
  ...new Set(
    compiledRoutesOf(WaveFWiringModule)
      .map((route) => route.binding)
      .filter((binding) => !catalogued.has(binding))
      .filter(
        (binding) => !unmappedBefore.has(binding) || captureRoutes.has(binding),
      ),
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
