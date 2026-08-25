import { APP_ROLES as ROLES, ROLE_HIERARCHY } from "@brightpath/shared/roles";
import { PERMISSIONS } from "./permissions";
import type { Role, RoleDefinition } from "./roles";

export const TVET_SUPPORT_ROLE_DEFINITIONS: Partial<
  Record<Role, RoleDefinition>
> = {
  [ROLES.HOD_TVET]: {
    name: ROLES.HOD_TVET,
    displayName: "Head of Trade/Department",
    description: "Head of vocational trade department",
    level: ROLE_HIERARCHY.hod_tvet,
    type: "school",
    color: "teal",
    assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.GRADES_VIEW,
      PERMISSIONS.GRADES_CREATE,
      PERMISSIONS.GRADES_UPDATE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CREATE,
      PERMISSIONS.TIMETABLE_VIEW,
      PERMISSIONS.TIMETABLE_UPDATE,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.REPORTS_CREATE,
    ],
  },

  [ROLES.INDUSTRIAL_LIAISON]: {
    name: ROLES.INDUSTRIAL_LIAISON,
    displayName: "Industrial Liaison Officer",
    description: "Industry relations and partnerships",
    level: ROLE_HIERARCHY.industrial_liaison,
    type: "school",
    color: "orange",
    assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.MESSAGES_VIEW,
      PERMISSIONS.MESSAGES_CREATE,
      PERMISSIONS.ANNOUNCEMENTS_VIEW,
    ],
  },

  [ROLES.ATTACHMENT_COORDINATOR]: {
    name: ROLES.ATTACHMENT_COORDINATOR,
    displayName: "Attachment Coordinator",
    description: "Industrial attachment coordination",
    level: ROLE_HIERARCHY.attachment_coordinator,
    type: "school",
    color: "violet",
    assignableBy: [
      ROLES.TVET_PRINCIPAL,
      ROLES.TVET_DEPUTY,
      ROLES.INDUSTRIAL_LIAISON,
    ],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CREATE,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.MESSAGES_VIEW,
      PERMISSIONS.MESSAGES_CREATE,
    ],
  },

  [ROLES.CHIEF_INSTRUCTOR]: {
    name: ROLES.CHIEF_INSTRUCTOR,
    displayName: "Chief Instructor",
    description: "Senior vocational instructor",
    level: ROLE_HIERARCHY.chief_instructor,
    type: "school",
    color: "blue",
    assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.GRADES_VIEW,
      PERMISSIONS.GRADES_CREATE,
      PERMISSIONS.GRADES_UPDATE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CREATE,
      PERMISSIONS.TIMETABLE_VIEW,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.MESSAGES_VIEW,
      PERMISSIONS.MESSAGES_CREATE,
      PERMISSIONS.LMS_VIEW,
      PERMISSIONS.LMS_CREATE,
    ],
  },

  [ROLES.INSTRUCTOR]: {
    name: ROLES.INSTRUCTOR,
    displayName: "Instructor",
    description: "Vocational instructor/trainer",
    level: 42,
    type: "school",
    color: "teal",
    assignableBy: [
      ROLES.TVET_PRINCIPAL,
      ROLES.TVET_DEPUTY,
      ROLES.HOD_TVET,
      ROLES.CHIEF_INSTRUCTOR,
    ],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.GRADES_VIEW,
      PERMISSIONS.GRADES_CREATE,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CREATE,
      PERMISSIONS.TIMETABLE_VIEW,
      PERMISSIONS.REPORTS_VIEW,
      PERMISSIONS.MESSAGES_VIEW,
      PERMISSIONS.MESSAGES_CREATE,
      PERMISSIONS.LMS_VIEW,
      PERMISSIONS.LMS_CREATE,
    ],
  },

  [ROLES.WORKSHOP_SUPERVISOR]: {
    name: ROLES.WORKSHOP_SUPERVISOR,
    displayName: "Workshop Supervisor",
    description: "Workshop/practical supervision",
    level: ROLE_HIERARCHY.workshop_supervisor,
    type: "school",
    color: "amber",
    assignableBy: [ROLES.TVET_PRINCIPAL, ROLES.TVET_DEPUTY, ROLES.HOD_TVET],
    permissions: [
      PERMISSIONS.STUDENTS_VIEW,
      PERMISSIONS.ATTENDANCE_VIEW,
      PERMISSIONS.ATTENDANCE_CREATE,
      PERMISSIONS.REPORTS_VIEW,
    ],
  },

  [ROLES.TECHNICIAN]: {
    name: ROLES.TECHNICIAN,
    displayName: "Technician",
    description: "Technical support for workshops/labs",
    level: ROLE_HIERARCHY.technician,
    type: "support",
    color: "gray",
    assignableBy: [
      ROLES.TVET_PRINCIPAL,
      ROLES.TVET_DEPUTY,
      ROLES.HOD_TVET,
      ROLES.WORKSHOP_SUPERVISOR,
    ],
    permissions: [PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.REPORTS_VIEW],
  },
};
