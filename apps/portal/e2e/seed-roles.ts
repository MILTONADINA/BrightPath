/**
 * Seeds the LOCAL stack with 2 tenants x 2 schools and one account per role
 * (tenant A and tenant B each get the full set), then writes the generated
 * credentials to the gitignored e2e/.accounts.local.json.
 *
 * Data goes through the NestJS API wherever an endpoint exists (tenant
 * onboarding, academic year, grade level, class, student, staff, guardian,
 * guardian link, enrolment). Direct SQL is bootstrap only: Auth-user/profile/
 * role rows for non-staff accounts, leaf schools, the local subscription row,
 * and the guardian -> Auth-user link.
 */
import { pathToFileURL } from 'node:url';
import { bindAccount, clearAccounts, writeAccounts, type Account, type AccountsFile, type TenantKey, type TenantRefs } from './seed/accounts';
import { assertBackendUsesLocalStack } from './seed/backend-guard';
import { displayNameOf } from './seed/names';
import { assertLocalHost, resolveLocalEnv, type LocalEnv } from './seed/local-env';
import { seedSchool, ensureStaffAccount, ensureYear } from './seed/seed-data';
import { ensureAuthUser, signIn } from './seed/seed-io';
import { ensureMember, ensureSchools, ensureSubscription, ensureTenant, mkAccount } from './seed/seed-people';

async function seedTenant(env: LocalEnv, t: TenantKey, accounts: Account[]): Promise<TenantRefs> {
  const ownerDraft = mkAccount(t, 'owner', null);
  const owner = bindAccount(ownerDraft, await ensureAuthUser(env, ownerDraft.email, ownerDraft.password));
  const tenant = await ensureTenant(env, t, owner);
  ensureSubscription(env, tenant.id);
  const schools = ensureSchools(env, t, tenant.id, tenant.rootOrgId);

  const member = async (role: 'seeder' | 'seeder2' | 'admin' | 'parent' | 'student', school: 's1' | 's2' | null) => {
    const draft = mkAccount(t, role, school);
    const orgId = school === null ? null : schools[school].orgId;
    return bindAccount(draft, await ensureMember(env, draft, tenant.id, orgId, displayNameOf(role, t)));
  };
  const seeder = await member('seeder', null);
  const seeder2 = await member('seeder2', 's2');
  const admin = await member('admin', 's1');
  const parent = await member('parent', 's1');
  const student = await member('student', 's1');

  const tokens = {
    seeder: await signIn(env, seeder.email, seeder.password),
    admin: await signIn(env, admin.email, admin.password),
    admin2: await signIn(env, seeder2.email, seeder2.password),
  };
  const yearId = await ensureYear(env, tenant.id, tokens.seeder);

  const s1 = schools.s1.orgId;
  const teacherDraft = mkAccount(t, 'teacher', 's1');
  const financeDraft = mkAccount(t, 'finance', 's1');
  const teacher = bindAccount(teacherDraft, await ensureStaffAccount(env, tokens.admin, teacherDraft, tenant.id, s1, displayNameOf('teacher', t), 'teacher'));
  // A school admin cannot grant a role above its own (403), so the principal is a bootstrap row.
  const principalDraft = mkAccount(t, 'principal', 's1');
  const principal = bindAccount(principalDraft, await ensureMember(env, principalDraft, tenant.id, s1, displayNameOf('principal', t)));
  const finance = bindAccount(financeDraft, await ensureStaffAccount(env, tokens.admin, financeDraft, tenant.id, s1, displayNameOf('finance', t), 'finance'));

  const s1Refs = await seedSchool(env, t, 's1', tenant, schools.s1, yearId, { admin: tokens.admin, seeder: tokens.seeder }, {
    teacherUserId: teacher.userId,
    studentAccount: { acct: student, userId: student.userId },
    parent: { acct: parent, userId: parent.userId },
  });
  const s2Refs = await seedSchool(env, t, 's2', tenant, schools.s2, yearId, { admin: tokens.admin2, seeder: tokens.seeder }, {});

  accounts.push(owner, seeder, seeder2, admin, principal, finance, teacher, parent, student);
  return { id: tenant.id, rootOrgId: tenant.rootOrgId, academicYearId: yearId, schools: { s1: s1Refs, s2: s2Refs } };
}

export async function seedRoles(): Promise<void> {
  const env = resolveLocalEnv();
  assertLocalHost('Database', env.dbUrl);
  assertLocalHost('Backend', env.backendUrl);
  const health = await fetch(`${env.backendUrl}/api/v1/health`, { redirect: 'error', signal: AbortSignal.timeout(5_000) }).catch(() => null);
  if (!health?.ok) throw new Error(`Local backend is not reachable at ${env.backendUrl}; start it first.`);
  // Most seed data is written through the backend, so prove it is wired to the local stack first.
  await assertBackendUsesLocalStack(env);

  // Passwords are reset from here on: a failed run must not leave the old credentials file behind.
  clearAccounts();
  const accounts: Account[] = [];
  const A = await seedTenant(env, 'A', accounts);
  const B = await seedTenant(env, 'B', accounts);
  const file: AccountsFile = { generatedAt: new Date().toISOString(), accounts, tenants: { A, B } };
  writeAccounts(file);
  console.log(`seed-roles: wrote ${accounts.length} accounts for 2 tenants x 2 schools`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  seedRoles().catch((error: unknown) => {
    console.error(`seed-roles failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
