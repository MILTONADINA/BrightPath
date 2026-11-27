import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { TvetController } from './tvet.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetIndustryReportingController } from './tvet-industry-reporting.controller';
import { TvetStatsController } from './tvet-stats.controller';
import { TvetUnitInstructorController } from './tvet-unit-instructor.controller';

const rolesFor = (controller: object, method: string): string[] =>
  Reflect.getMetadata(
    ROLES_KEY,
    (controller as Record<string, unknown>)[method],
  ) ?? [];

describe('TVET route role contracts', () => {
  it('admits TVET_PRINCIPAL to competency-unit create and read', () => {
    const create = rolesFor(TvetController.prototype, 'createCompetencyUnit');
    const list = rolesFor(TvetController.prototype, 'findAllCompetencyUnits');
    expect(create).toContain(UserRole.TVET_PRINCIPAL);
    expect(list).toContain(UserRole.TVET_PRINCIPAL);
    expect(create).toContain(UserRole.ADMIN);
    expect(list).toContain(UserRole.TEACHER);
    expect(create).not.toContain(UserRole.STUDENT);
  });

  it('admits HOD_TVET to instructor assignment without widening deletion', () => {
    const assign = rolesFor(TvetUnitInstructorController.prototype, 'assign');
    const remove = rolesFor(TvetController.prototype, 'deleteCompetencyUnit');
    expect(assign).toContain(UserRole.HOD_TVET);
    expect(assign).toContain(UserRole.ADMIN);
    expect(remove).not.toContain(UserRole.HOD_TVET);
  });

  it('admits INDUSTRIAL_LIAISON to placements and partner maintenance', () => {
    const placements = rolesFor(
      TvetIndustryReportingController.prototype,
      'getPlacements',
    );
    const createPartner = rolesFor(
      TvetIndustryController.prototype,
      'createPartner',
    );
    const deletePartner = rolesFor(
      TvetIndustryController.prototype,
      'deletePartner',
    );
    expect(placements).toContain(UserRole.INDUSTRIAL_LIAISON);
    expect(placements).toContain(UserRole.ATTACHMENT_COORDINATOR);
    expect(createPartner).toContain(UserRole.INDUSTRIAL_LIAISON);
    expect(placements).toContain(UserRole.ADMIN);
    expect(createPartner).toContain(UserRole.PRINCIPAL);
    expect(deletePartner).not.toContain(UserRole.INDUSTRIAL_LIAISON);
  });

  it('binds each canonical TVET dashboard audience to its stats route', () => {
    const expectedRolesByMethod: Record<string, UserRole[]> = {
      getPrincipalStats: [
        UserRole.TVET_PRINCIPAL,
        UserRole.TVET_DEPUTY,
        UserRole.TVET_REGISTRAR,
      ],
      getLiaisonStats: [
        UserRole.INDUSTRIAL_LIAISON,
        UserRole.ATTACHMENT_COORDINATOR,
      ],
      getHodStats: [UserRole.HOD_TVET],
      getWorkshopStats: [UserRole.WORKSHOP_SUPERVISOR],
    };

    expect(
      rolesFor(TvetStatsController.prototype, 'getPrincipalStats'),
    ).toContain(UserRole.TVET_PRINCIPAL);

    for (const [method, expectedRoles] of Object.entries(
      expectedRolesByMethod,
    )) {
      const routeRoles = rolesFor(TvetStatsController.prototype, method);
      for (const role of expectedRoles) expect(routeRoles).toContain(role);
    }
  });
});
