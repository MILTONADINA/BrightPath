import { Reflector } from '@nestjs/core';
import { UniversityRegistrarController } from './university-registrar.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import {
  LECTURER_DASHBOARD_ROLES,
  REGISTRAR_DASHBOARD_ROLES,
} from './university-dashboard-roles';

/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable.
 *
 * These five university roles are offered by the portal staff picker, pass
 * `getStaffRoles()` on POST /staff and clear the invitation ceiling, and the
 * portal capability map routes each of them to a university dashboard — yet
 * none of them appeared in a single `@Roles(...)` anywhere in the backend.
 * `RolesGuard` matches exactly (`ROLE_IMPLICATIONS` widens only
 * class_teacher→teacher), so the account authorised nothing and every call the
 * dashboard makes answered 403.
 */
const reflector = new Reflector();

const rolesFor = (handler: string): AppRole[] =>
  reflector.get<AppRole[]>(
    ROLES_KEY,
    UniversityRegistrarController.prototype[
      handler as keyof UniversityRegistrarController
    ] as unknown as () => unknown,
  ) ?? [];

const REGISTRAR_HANDLERS = [
  'getRegistrarStats',
  'getRecentStudents',
  'getTranscriptRequests',
];
const LECTURER_HANDLERS = ['getLecturerStats', 'getLecturerCourses'];

describe('university dashboard role reachability (INV-AUTHZ-002)', () => {
  it.each([
    ['academic_advisor', APP_ROLES.ACADEMIC_ADVISOR, REGISTRAR_HANDLERS],
    ['research_assistant', APP_ROLES.RESEARCH_ASSISTANT, LECTURER_HANDLERS],
    ['associate_professor', APP_ROLES.ASSOCIATE_PROFESSOR, LECTURER_HANDLERS],
    ['tutorial_assistant', APP_ROLES.TUTORIAL_ASSISTANT, LECTURER_HANDLERS],
    ['professor', APP_ROLES.PROFESSOR, LECTURER_HANDLERS],
  ])(
    '%s can reach the dashboard the portal routes it to',
    (_label, role, handlers) => {
      expect(handlers.length).toBeGreaterThan(0);
      for (const handler of handlers) {
        expect(rolesFor(handler)).toContain(role);
      }
    },
  );

  it('does not widen the registrar office to the lecturer audience', () => {
    // The advisor's grant is a READ of the registrar dashboard, nothing more.
    for (const handler of LECTURER_HANDLERS) {
      expect(rolesFor(handler)).not.toContain(APP_ROLES.ACADEMIC_ADVISOR);
    }
    for (const handler of REGISTRAR_HANDLERS) {
      expect(rolesFor(handler)).not.toContain(APP_ROLES.RESEARCH_ASSISTANT);
      expect(rolesFor(handler)).not.toContain(APP_ROLES.TUTORIAL_ASSISTANT);
    }
  });

  it('keeps every role the routes already granted', () => {
    for (const handler of REGISTRAR_HANDLERS) {
      expect(rolesFor(handler)).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.VICE_CHANCELLOR,
          UserRole.REGISTRAR,
        ]),
      );
    }
    for (const handler of LECTURER_HANDLERS) {
      expect(rolesFor(handler)).toEqual(
        expect.arrayContaining([
          UserRole.ADMIN,
          UserRole.TEACHER,
          UserRole.SENIOR_LECTURER,
          UserRole.LECTURER,
          UserRole.ASSISTANT_LECTURER,
        ]),
      );
    }
  });

  it('declares each dashboard audience once, so a new role is granted once', () => {
    for (const handler of REGISTRAR_HANDLERS) {
      expect(rolesFor(handler)).toEqual(REGISTRAR_DASHBOARD_ROLES);
    }
    for (const handler of LECTURER_HANDLERS) {
      expect(rolesFor(handler)).toEqual(LECTURER_DASHBOARD_ROLES);
    }
  });
});
