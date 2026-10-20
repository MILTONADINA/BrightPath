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
import { writeAccounts, type Account, type AccountsFile, type TenantKey, type TenantRefs } from './seed/accounts';
import { assertLocalHost, resolveLocalEnv, type LocalEnv } from './seed/local-env';
import { seedSchool, ensureStaffAccount, ensureYear } from './seed/seed-data';
import { ensureAuthUser, signIn } from './seed/seed-io';
import { ensureMember, ensureSchools, ensureSubscription, ensureTenant, mkAccount } from './seed/seed-people';

async function seedTenant(env: LocalEnv, t: TenantKey, accounts: Account[]): Promise<TenantRefs> {
  const owner = mkAccount(t, 'owner', null);
  owner.userId = await ensureAuthUser(env, owner.email, owner.password);
  const tenant = await ensureTenant(env, t, owner);
  ensureSubscription(env, tenant.id);
  const schools = ensureSchools(env, t, tenant.id, tenant.rootOrgId);

  const seeder = mkAccount(t, 'seeder', null);
  const seeder2 = mkAccount(t, 'seeder2', 's2');
  const admin = mkAccount(t, 'admin', 's1');
  const parent = mkAccount(t, 'parent', 's1');
  const student = mkAccount(t, 'student', 's1');
  seeder.userId = await ensureMember(env, seeder, tenant.id, null, `E2E Seeder ${t}`);
  seeder2.userId = await ensureMember(env, seeder2, tenant.id, schools.s2.orgId, `E2E School 2 Admin ${t}`);
  admin.userId = await ensureMember(env, admin, tenant.id, schools.s1.orgId, `E2E Admin ${t}`);
  parent.userId = await ensureMember(env, parent, tenant.id, schools.s1.orgId, `E2E Parent ${t}`);
  student.userId = await ensureMember(env, student, tenant.id, schools.s1.orgId, `E2E Student ${t}`);

  const tokens = {
    seeder: await signIn(env, seeder.email, seeder.password),
    admin: await signIn(env, admin.email, admin.password),
    admin2: await signIn(env, seeder2.email, seeder2.password),
  };
  const yearId = await ensureYear(env, tenant.id, tokens.seeder);

  const teacher = mkAccount(t, 'teacher', 's1');
  const principal = mkAccount(t, 'principal', 's1');
  const finance = mkAccount(t, 'finance', 's1');
  const s1 = schools.s1.orgId;
  teacher.userId = await ensureStaffAccount(env, tokens.admin, teacher, tenant.id, s1, `E2E Teacher ${t}`, 'teacher');
  // A school admin cannot grant a role above its own (403), so the principal is a bootstrap row.
  principal.userId = await ensureMember(env, principal, tenant.id, s1, `E2E Principal ${t}`);
  finance.userId = await ensureStaffAccount(env, tokens.admin, finance, tenant.id, s1, `E2E Finance ${t}`, 'finance');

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
  const health = await fetch(`${env.backendUrl}/api/v1/health`).catch(() => null);
  if (!health?.ok) throw new Error(`Local backend is not reachable at ${env.backendUrl}; start it first.`);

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
