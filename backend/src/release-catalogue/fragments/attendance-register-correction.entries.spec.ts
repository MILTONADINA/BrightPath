/**
 * One exact DISABLED release-catalogue entry for each of the two
 * submitted-register operations, the routes the AttendanceModule mounts, and
 * the same entries carried literally by the shared catalogue.
 */
import 'reflect-metadata';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { AttendanceModule } from '../../attendance/attendance.module';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { ATTENDANCE_REGISTER_CORRECTION_CATALOGUE_ENTRIES as entries } from './attendance-register-correction.entries';

const BINDINGS = [
  'POST /api/v1/attendance/records/:id/corrections',
  'POST /api/v1/attendance/records/:id/reopen',
];

const mounted = discoverReleaseControllers(
  Reflect.getMetadata('controllers', AttendanceModule) as never[],
)
  .flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  )
  .filter((binding) => BINDINGS.includes(binding))
  .sort();

describe('submitted-register correction release-catalogue entries', () => {
  it('holds one entry for each route the attendance module mounts', () => {
    expect(mounted).toEqual(BINDINGS);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(BINDINGS);
    expect(entries.map((entry) => entry.catalogue_operation_id)).toEqual([
      'attendance.register.mark.correct',
      'attendance.register.reopen',
    ]);
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      BINDINGS.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('is carried unchanged by the shared catalogue, with no id or binding taken twice', () => {
    expect(entries).toHaveLength(2);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
  });

  it('leaves both disabled: listed, and refused while nothing admits them', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const binding of BINDINGS) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    }
  });
});
