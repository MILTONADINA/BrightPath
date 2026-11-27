/** Capability matrix consulted by POST /auth/roles/permissions/check. */
export const ROLE_PERMISSIONS: Record<string, Record<string, string[]>> = {
  platform_admin: { '*': ['*'] },
  owner: { '*': ['*'] },
  org_admin: {
    schools: ['create', 'read', 'update'],
    students: ['read'],
    staff: ['read'],
  },
  principal: { students: ['read', 'update'], staff: ['read', 'update'] },
  teacher: {
    students: ['read'],
    assessments: ['create', 'read', 'update'],
    grades: ['create', 'read', 'update'],
  },
  finance: {
    invoices: ['create', 'read', 'update', 'delete'],
    payments: ['create', 'read', 'update'],
  },
  parent: { students: ['read'], grades: ['read'], invoices: ['read'] },
};
