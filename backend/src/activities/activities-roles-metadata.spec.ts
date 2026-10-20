import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ActivitiesController } from './activities.controller';
import { ActivitiesHousePointsController } from './activities-house-points.controller';
import { ActivitiesHousesController } from './activities-houses.controller';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesSportsController } from './activities-sports.controller';

// RolesGuard is stubbed in the controller specs, so these assertions are the
// only guard against widening a mutation route's @Roles to a non-staff role.
type Handler = (...args: never[]) => unknown;
const rolesFor = (handler: Handler): string[] =>
  Reflect.getMetadata(ROLES_KEY, handler) ?? [];

const controllers = [
  ActivitiesController,
  ActivitiesHousePointsController,
  ActivitiesHousesController,
  ActivitiesParticipationController,
  ActivitiesSessionsController,
  ActivitiesSportsController,
];

const mutationHandlers = controllers.flatMap((controller) =>
  Object.getOwnPropertyNames(controller.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({
      label: `${controller.name}.${name}`,
      handler: controller.prototype[name] as Handler,
    }))
    .filter(({ handler }) => {
      const verb = Reflect.getMetadata(METHOD_METADATA, handler);
      return verb !== undefined && verb !== RequestMethod.GET;
    }),
);

describe('activities mutation routes @Roles metadata', () => {
  it('discovers the mutation handlers of every activities controller', () => {
    expect(mutationHandlers.length).toBeGreaterThanOrEqual(15);
  });

  it.each(mutationHandlers.map((h) => [h.label, h.handler] as const))(
    '%s is staff-only (no student/parent/cook)',
    (_label, handler) => {
      const roles = rolesFor(handler);
      expect(roles).not.toHaveLength(0);
      for (const denied of [UserRole.STUDENT, UserRole.PARENT, UserRole.COOK]) {
        expect(roles).not.toContain(denied);
      }
    },
  );

  it('deleting an activity is ADMIN only', () => {
    expect(rolesFor(ActivitiesController.prototype.deleteActivity)).toEqual([
      UserRole.ADMIN,
    ]);
  });

  it('house create/update/assign are ADMIN/PRINCIPAL only', () => {
    for (const handler of [
      ActivitiesHousesController.prototype.createHouse,
      ActivitiesHousesController.prototype.updateHouse,
      ActivitiesHousesController.prototype.assignStudentToHouse,
    ]) {
      expect(rolesFor(handler)).toEqual([UserRole.ADMIN, UserRole.PRINCIPAL]);
    }
  });

  it('house points award/deduct are ADMIN/PRINCIPAL/TEACHER only', () => {
    for (const handler of [
      ActivitiesHousePointsController.prototype.awardHousePoints,
      ActivitiesHousePointsController.prototype.deductHousePoints,
    ]) {
      expect(rolesFor(handler)).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
      ]);
    }
  });

  it('participation unenroll/update and session cancel keep the operator set', () => {
    for (const handler of [
      ActivitiesParticipationController.prototype.unenrollStudent,
      ActivitiesParticipationController.prototype.updateParticipation,
      ActivitiesSessionsController.prototype.cancelSession,
    ]) {
      const roles = rolesFor(handler);
      expect(roles).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.TEACHER]),
      );
    }
  });
});

describe('activities session routes @Roles metadata (exact sets)', () => {
  const OPERATORS = [
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.SENIOR_MASTER,
    UserRole.GAMES_MASTER,
    UserRole.PATRON,
  ];

  it('the sessions list admits the operators and students, and nobody else', () => {
    expect(
      rolesFor(ActivitiesSessionsController.prototype.findSessions),
    ).toEqual([...OPERATORS, UserRole.STUDENT]);
  });

  it.each([
    ['createSession'],
    ['updateSession'],
    ['cancelSession'],
    ['recordSessionAttendance'],
  ] as const)('%s is exactly the operator set', (name) => {
    expect(rolesFor(ActivitiesSessionsController.prototype[name])).toEqual(
      OPERATORS,
    );
  });
});
