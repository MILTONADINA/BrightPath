export const FIRST_RUN_ACTIONS = {
  school: { href: '/admin/school-settings', label: 'Review school details' },
  academics: { href: '/admin/academic-structure', label: 'Set up academic structure' },
  staff: { href: '/identity/invitations', label: 'Invite your first staff member' },
  learners: { href: '/students/onboard', label: 'Add your first learners' },
  approvers: { href: '/admin/role-grants', label: 'Invite and name an approver' },
} as const;
export type FirstRunActionId = keyof typeof FIRST_RUN_ACTIONS;
export type CanOpenFirstRun = (path: string) => boolean;
