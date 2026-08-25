export type AuthPrincipal =
  | 'default'
  | 'admin'
  | 'teacher'
  | 'parent'
  | 'student'
  | 'finance';

export type AuthCredentials = { email: string; password: string } | null;

type AuthEnvironment = Record<string, string | undefined>;

function credentials(email: string | undefined, password: string | undefined): AuthCredentials {
  return email && password ? { email, password } : null;
}

export function resolvePrincipalCredentials(
  environment: AuthEnvironment,
): Record<AuthPrincipal, AuthCredentials> {
  return {
    default: credentials(environment.E2E_USER_EMAIL, environment.E2E_USER_PASSWORD),
    admin: credentials(environment.E2E_ADMIN_EMAIL, environment.E2E_ADMIN_PASSWORD),
    teacher: credentials(environment.E2E_TEACHER_EMAIL, environment.E2E_TEACHER_PASSWORD),
    parent: credentials(environment.E2E_PARENT_EMAIL, environment.E2E_PARENT_PASSWORD),
    student: credentials(environment.E2E_STUDENT_EMAIL, environment.E2E_STUDENT_PASSWORD),
    finance: credentials(environment.E2E_FINANCE_EMAIL, environment.E2E_FINANCE_PASSWORD),
  };
}

export const requirementLabels: Record<AuthPrincipal, string> = {
  default: 'E2E_USER_EMAIL / E2E_USER_PASSWORD',
  admin: 'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD',
  teacher: 'E2E_TEACHER_EMAIL / E2E_TEACHER_PASSWORD',
  parent: 'E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD',
  student: 'E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD',
  finance: 'E2E_FINANCE_EMAIL / E2E_FINANCE_PASSWORD',
};
