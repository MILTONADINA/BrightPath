import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DisciplinaryActionsController } from './disciplinary-actions.controller';
import { DisciplinaryCounselingController } from './disciplinary-counseling.controller';
import { DisciplinaryHearingsController } from './disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from './disciplinary-sanctions.controller';
import { DisciplinaryController } from './disciplinary.controller';

describe('canonical discipline authorization profile', () => {
  const coreHandlers = [
    DisciplinaryController.prototype.createIncident,
    DisciplinaryController.prototype.findAllIncidents,
    DisciplinaryController.prototype.findIncident,
    DisciplinaryController.prototype.updateIncident,
    DisciplinaryActionsController.prototype.createAction,
    DisciplinaryActionsController.prototype.updateAction,
    DisciplinaryActionsController.prototype.completeAction,
    DisciplinaryHearingsController.prototype.scheduleHearing,
    DisciplinaryHearingsController.prototype.findHearings,
    DisciplinaryHearingsController.prototype.updateHearing,
    DisciplinaryHearingsController.prototype.recordHearingOutcome,
    DisciplinarySanctionsController.prototype.createSanction,
    DisciplinarySanctionsController.prototype.findSanctions,
    DisciplinarySanctionsController.prototype.updateSanction,
    DisciplinarySanctionsController.prototype.completeSanction,
    DisciplinaryCounselingController.prototype.getStats,
  ];

  it.each([
    UserRole.SENIOR_MASTER,
    UserRole.DISCIPLINE_MASTER,
    UserRole.DEPUTY_PRINCIPAL,
  ])(
    'grants %s the core discipline workflow without granting lab staff',
    (role) => {
      expect(coreHandlers).not.toHaveLength(0);
      for (const handler of coreHandlers) {
        const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
        expect(roles).not.toHaveLength(0);
        expect(roles).toContain(role);
        expect(roles).toContain(UserRole.ADMIN);
        expect(roles).not.toContain(UserRole.LAB_TECHNICIAN);
      }
    },
  );
});
