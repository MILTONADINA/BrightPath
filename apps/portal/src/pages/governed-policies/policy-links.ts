export interface SetupLink {
  to: string;
  label: string;
}

/** Children of the page that links to them, so they open for the same people. */
export const SCHOOL_POLICY_LINKS: SetupLink[] = [
  { to: '/admin/role-grants/admissions-policies', label: 'Admissions policies' },
  { to: '/admin/role-grants/legal-holds', label: 'Legal holds' },
];

export const PLATFORM_POLICY_LINKS: SetupLink[] = [
  { to: '/platform-admin/signals/jurisdiction-profiles', label: 'Jurisdiction profiles' },
  { to: '/platform-admin/signals/profile-cells', label: 'Profile cells' },
];
