import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ActivitiesController } from './activities.controller';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';

const rolesFor = (handler: (...args: never[]) => unknown): string[] =>
  Reflect.getMetadata(ROLES_KEY, handler) ?? [];

describe('canonical activities authorization profile', () => {
  const coreHandlers = [
    ActivitiesController.prototype.createActivity,
    ActivitiesController.prototype.findAllActivities,
    ActivitiesController.prototype.updateActivity,
    ActivitiesParticipationController.prototype.enrollStudent,
    ActivitiesParticipationController.prototype.updateParticipation,
    ActivitiesSessionsController.prototype.createSession,
    ActivitiesSessionActionsController.prototype.recordSessionAttendance,
    ActivitiesSportsController.prototype.getSportsStats,
    ActivitiesSportsController.prototype.getSportsTeams,
    ActivitiesSportsWritesController.prototype.createSportsTeam,
    ActivitiesSportsController.prototype.getSportsEvents,
    ActivitiesSportsWritesController.prototype.createSportsEvent,
    ActivitiesSportsWritesController.prototype.updateSportsEvent,
  ];

  it.each([UserRole.GAMES_MASTER, UserRole.SENIOR_MASTER, UserRole.PATRON])(
    'grants %s every core handler while preserving the established operators',
    (role) => {
      expect(coreHandlers).not.toHaveLength(0);
      for (const handler of coreHandlers) {
        const roles = rolesFor(handler);
        expect(roles).not.toHaveLength(0);
        expect(roles).toContain(role);
        expect(roles).toContain(UserRole.ADMIN);
        expect(roles).not.toContain(UserRole.COOK);
      }
    },
  );
});
