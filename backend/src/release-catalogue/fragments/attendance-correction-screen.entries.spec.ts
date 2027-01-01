/** One exact DISABLED entry per route of the correction screen and second person. */
import 'reflect-metadata';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { AttendanceModule } from '../../attendance/attendance.module';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { ATTENDANCE_CORRECTION_SCREEN_CATALOGUE_ENTRIES as entries } from './attendance-correction-screen.entries';

const mounted = discoverReleaseControllers(
  Reflect.getMetadata('controllers', AttendanceModule) as never[],
).flatMap((controller) =>
  controller.handlers.flatMap((handler) =>
    handlerBindings(controller.metatype, handler),
  ),
);

describe('correction screen release-catalogue entries', () => {
  it('names six mounted routes and passes the entry rules', () => {
    expect(entries).toHaveLength(6);
    for (const entry of entries) expect(mounted).toContain(entry.binding);
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
  });

  it('is carried unchanged by the shared catalogue and stays disabled', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const entry of entries) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) =>
            other.catalogue_operation_id === entry.catalogue_operation_id ||
            other.binding === entry.binding,
        ),
      ).toEqual([entry]);
      expect(
        decideCatalogueGate({
          binding: entry.binding as string,
          index,
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
    }
  });
});
