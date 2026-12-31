import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { UniversityModule } from './university.module';
import { UniversityExamsModule } from './university-exams.module';
import { StoredStructureCapabilityGrants } from './university-stored-grants.helper';
import { UniversityStructureVersionsModule } from './university-structure-versions.module';
import {
  ACADEMIC_OFFICE_POLICY,
  ACADEMIC_STRUCTURE_RULES,
  NoAcademicOfficePolicy,
  NoAcademicStructureRules,
  NoRegistrationPreparationAuthority,
  REGISTRATION_PREPARATION_AUTHORITY,
  TERTIARY_CAPABILITY_GRANTS,
} from './university-tertiary-ports';
import {
  PrismaStaffLeafAssignmentReader,
  STAFF_LEAF_ASSIGNMENTS,
} from './university-staff-assignment.reader';

type Ctor = new (...args: never[]) => unknown;
const controllersOf = (mod: object) =>
  (Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, mod) ?? []) as Ctor[];

/** Feature 61 FR-003: every university route sits behind family admission. */
describe('university module wiring', () => {
  it.each([
    ['UniversityModule', UniversityModule],
    ['UniversityExamsModule', UniversityExamsModule],
  ])(
    '%s applies the admission middleware to every one of its controllers',
    (_name, Mod) => {
      const forRoutes = jest.fn();
      const apply = jest.fn(() => ({ forRoutes }));
      new (
        Mod as unknown as new () => { configure(c: unknown): void }
      )().configure({
        apply,
      });
      expect(apply).toHaveBeenCalledWith(FamilyRouteAdmissionMiddleware);
      const controllers = controllersOf(Mod);
      expect(controllers.length).toBeGreaterThan(0);
      expect(forRoutes.mock.calls[0]).toEqual(controllers);
    },
  );

  it('binds the capability port to the stored reader and every other FR-016..FR-019 port deny-by-default', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      UniversityStructureVersionsModule,
    ) as Array<{ provide?: unknown; useClass?: unknown }>;
    const bound = new Map(
      providers
        .filter((p) => typeof p === 'object' && 'provide' in p)
        .map((p) => [p.provide, p.useClass]),
    );
    expect(bound.get(TERTIARY_CAPABILITY_GRANTS)).toBe(
      StoredStructureCapabilityGrants,
    );
    expect(bound.get(ACADEMIC_STRUCTURE_RULES)).toBe(NoAcademicStructureRules);
    expect(bound.get(ACADEMIC_OFFICE_POLICY)).toBe(NoAcademicOfficePolicy);
    expect(bound.get(REGISTRATION_PREPARATION_AUTHORITY)).toBe(
      NoRegistrationPreparationAuthority,
    );
    expect(bound.get(STAFF_LEAF_ASSIGNMENTS)).toBe(
      PrismaStaffLeafAssignmentReader,
    );
    expect(
      Reflect.getMetadata(
        MODULE_METADATA.EXPORTS,
        UniversityStructureVersionsModule,
      ),
    ).toEqual([STAFF_LEAF_ASSIGNMENTS]);
    expect(controllersOf(UniversityStructureVersionsModule)).toHaveLength(4);
  });
});
