import 'reflect-metadata';
import { Controller, Get, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { FamilyOperationEntry } from './graph-department-policy-policy-helper';
import {
  declaredFamilyControllers,
  declaredFamilyHandlers,
  FAMILY_WITHHELD_ROUTE_METADATA,
  familyAdmittedInCatalogue,
  familyControllersInBuild,
  familyInBuild,
  FamilyRouteInBuild,
} from './department-family-release.helper';

/**
 * Feature 13 FR-003 helper: a department family is in a release-restricted
 * build only when the catalogue input admits one of its operations with a
 * complete mapping; development and test builds keep every family.
 */
const PRODUCTION = { NODE_ENV: 'production' };
const TEST = { NODE_ENV: 'test' };

const admittedLibrary: FamilyOperationEntry[] = [
  {
    catalogueOperationId: 'library.loan.issue',
    family: 'BP-DEPT-LIBRARY-001',
    state: 'ADMITTED',
    admission: {
      actorCapability: 'library.loan.issue',
      scopePredicate: 'TENANT_AND_LEAF',
      releaseProfileRow: 'BP-LIBRARY-LOAN-001',
    },
  },
];

class FirstFamilyController {}
class SecondFamilyController {}

describe('department family release helper (feature 13 FR-003)', () => {
  it('FR-003: the committed catalogue admits no family, so a release-restricted runtime builds none and development or test builds keep all', () => {
    expect(familyAdmittedInCatalogue('BP-DEPT-COUNSEL-001')).toBe(false);
    expect(familyInBuild('BP-DEPT-COUNSEL-001', PRODUCTION)).toBe(false);
    expect(familyInBuild('BP-DEPT-COUNSEL-001', {})).toBe(false);
    expect(
      familyInBuild('BP-DEPT-COUNSEL-001', { NODE_ENV: 'test', VERCEL: '1' }),
    ).toBe(false);
    expect(familyInBuild('BP-DEPT-COUNSEL-001', TEST)).toBe(true);
    expect(
      familyInBuild('BP-DEPT-COUNSEL-001', { NODE_ENV: 'development' }),
    ).toBe(true);
  });

  it('FR-003: only an admitted operation with a complete mapping puts its own family in the build; an invalid catalogue admits nothing', () => {
    expect(
      familyAdmittedInCatalogue('BP-DEPT-LIBRARY-001', admittedLibrary),
    ).toBe(true);
    expect(
      familyInBuild('BP-DEPT-LIBRARY-001', PRODUCTION, admittedLibrary),
    ).toBe(true);
    expect(
      familyInBuild('BP-DEPT-TRANSPORT-001', PRODUCTION, admittedLibrary),
    ).toBe(false);
    const withoutMapping: FamilyOperationEntry[] = [
      { ...admittedLibrary[0], admission: undefined },
    ];
    expect(
      familyAdmittedInCatalogue('BP-DEPT-LIBRARY-001', withoutMapping),
    ).toBe(false);
  });

  it('FR-003: familyControllersInBuild records every declaration and returns the controllers only when the family is in the build', () => {
    const controllers = [FirstFamilyController, SecondFamilyController];
    expect(
      familyControllersInBuild('BP-DEPT-ICT-001', controllers, PRODUCTION),
    ).toEqual([]);
    expect(
      familyControllersInBuild('BP-DEPT-ICT-001', controllers, TEST),
    ).toEqual(controllers);
    expect(
      familyControllersInBuild(
        'BP-DEPT-LIBRARY-001',
        [FirstFamilyController],
        PRODUCTION,
        admittedLibrary,
      ),
    ).toEqual([FirstFamilyController]);
    expect([...declaredFamilyControllers().get('BP-DEPT-ICT-001')!]).toEqual(
      expect.arrayContaining(controllers),
    );
  });

  it('FR-003: FamilyRouteInBuild strips the route of a legacy family handler outside the build and leaves it otherwise', () => {
    @Controller('legacy')
    class LegacyController {
      @FamilyRouteInBuild('BP-DEPT-COUNSEL-001', PRODUCTION)
      @Get('counseling')
      hidden() {
        return 'hidden';
      }

      @FamilyRouteInBuild('BP-DEPT-COUNSEL-001', TEST)
      @Get('counseling-dev')
      kept() {
        return 'kept';
      }

      @Get('other')
      other() {
        return 'other';
      }
    }
    const proto = LegacyController.prototype;
    expect(Reflect.getMetadata(PATH_METADATA, proto.hidden)).toBeUndefined();
    expect(Reflect.getMetadata(METHOD_METADATA, proto.hidden)).toBeUndefined();
    expect(
      Reflect.getMetadata(FAMILY_WITHHELD_ROUTE_METADATA, proto.hidden),
    ).toEqual({ path: 'counseling', method: RequestMethod.GET });
    expect(
      Reflect.getMetadata(FAMILY_WITHHELD_ROUTE_METADATA, proto.kept),
    ).toBeUndefined();
    expect(Reflect.getMetadata(PATH_METADATA, proto.kept)).toBe(
      'counseling-dev',
    );
    expect(Reflect.getMetadata(PATH_METADATA, proto.other)).toBe('other');
    expect([...declaredFamilyHandlers().get('BP-DEPT-COUNSEL-001')!]).toEqual(
      expect.arrayContaining([
        'LegacyController.hidden',
        'LegacyController.kept',
      ]),
    );
  });

  it('FR-003: FamilyRouteInBuild ignores a descriptor that holds no function', () => {
    const descriptor: PropertyDescriptor = { value: 'not a handler' };
    FamilyRouteInBuild('BP-DEPT-SECURITY-001', PRODUCTION)(
      { constructor: { name: 'Plain' } },
      'value',
      descriptor,
    );
    expect(descriptor.value).toBe('not a handler');
    expect([
      ...declaredFamilyHandlers().get('BP-DEPT-SECURITY-001')!,
    ]).toContain('Plain.value');
  });
});
