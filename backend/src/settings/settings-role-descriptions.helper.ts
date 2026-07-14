import { ROLE_HIERARCHY } from '../auth/app-roles';

/**
 * Reference documentation for the role hierarchy, derived from the backend's
 * single source of truth (ROLE_HIERARCHY in app-roles.ts). Consumed by the
 * portal Role Definitions & Permissions page (RolePermissionsReference.tsx).
 *
 * role_name / description / permissions are derived from the authority tier —
 * generic-by-tier rather than hand-authored per role, so the list stays honest
 * and automatically covers every role defined in the source of truth.
 */
export interface RoleDescription {
  role_key: string;
  role_name: string;
  description: string;
  hierarchy_level: number;
  permissions: string[];
}

/** Acronyms that must not be title-cased when humanizing a role key. */
const ACRONYMS: Record<string, string> = {
  hod: 'HOD',
  tvet: 'TVET',
  vc: 'VC',
  dvc: 'DVC',
  dos: 'DOS',
};

/** Turn a snake_case role key into a human-readable name. */
export function humanizeRole(key: string): string {
  return key
    .split('_')
    .map(
      (word) => ACRONYMS[word] ?? word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

interface Tier {
  max: number;
  description: string;
  permissions: string[];
}

/** Authority tiers (lower hierarchy level = more authority). */
const TIERS: Tier[] = [
  {
    max: 10,
    description:
      'Platform and tenant governance with full administrative control.',
    permissions: [
      'manage_tenant',
      'manage_users',
      'manage_billing',
      'manage_settings',
      'view_all_data',
    ],
  },
  {
    max: 29,
    description:
      'Institutional leadership overseeing academics, staff and operations.',
    permissions: [
      'manage_staff',
      'manage_academics',
      'approve_requests',
      'view_reports',
      'manage_settings',
    ],
  },
  {
    max: 39,
    description:
      'Departmental and administrative management within their remit.',
    permissions: [
      'manage_department',
      'verify_grades',
      'manage_schedules',
      'view_reports',
    ],
  },
  {
    max: 49,
    description:
      'Teaching staff delivering instruction and recording student progress.',
    permissions: [
      'mark_attendance',
      'enter_grades',
      'manage_own_classes',
      'message_parents',
    ],
  },
  {
    max: 70,
    description: 'Support staff serving day-to-day school operations.',
    permissions: ['view_assigned_data', 'record_activity', 'message_staff'],
  },
  {
    max: Infinity,
    description:
      'End users with access scoped to their own or their child records.',
    permissions: [
      'view_own_records',
      'receive_notifications',
      'message_school',
    ],
  },
];

function tierFor(level: number): Tier {
  return TIERS.find((t) => level <= t.max) ?? TIERS[TIERS.length - 1];
}

/** Build the full role-description reference list from the role hierarchy. */
export function buildRoleDescriptions(): RoleDescription[] {
  return Object.entries(ROLE_HIERARCHY)
    .map(([role_key, hierarchy_level]) => {
      const tier = tierFor(hierarchy_level);
      return {
        role_key,
        role_name: humanizeRole(role_key),
        description: tier.description,
        hierarchy_level,
        permissions: tier.permissions,
      };
    })
    .sort(
      (a, b) =>
        a.hierarchy_level - b.hierarchy_level ||
        a.role_key.localeCompare(b.role_key),
    );
}
