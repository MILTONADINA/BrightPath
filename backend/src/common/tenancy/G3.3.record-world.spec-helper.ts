/**
 * INV-TENANCY-099: the two schools, the foreign tenant and the stored approver
 * nominations the wave a1 record rows run over. Every read answers only what
 * its own `where` asks for (service_role bypasses RLS).
 */
import { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { fakeDb } from '../../departments/school-records/school-record-fake-db.spec-helper';
import { SchoolNamedApprovers } from '../../departments/school-records/school-named-approvers';
import {
  W,
  seedWorld,
  uuid,
} from '../../departments/school-records/school-record-world.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';

export const TEAM = uuid(95);
/** A person nominated at the other tenant's own school. */
export const FOREIGN_APPROVER = uuid(26);

export interface Caller {
  readonly userId: string;
  readonly tenantId?: string;
  readonly impersonated?: boolean;
}

export async function recordWorld() {
  const fake = fakeDb();
  await seedWorld(fake.prisma);
  const table = (name: string) => (fake.tables[name] ??= []);
  for (const school of table('organizations'))
    Object.assign(school, { is_active: true, archived_at: null });
  table('sports_teams').push({ id: TEAM, tenant_id: W.tenant });
  const joins = (userId: string, school: string, tenant: string = W.tenant) => {
    table('profiles').push({ id: userId, tenant_id: tenant, status: 'active' });
    table('user_roles').push({
      id: `${userId}|${school}`,
      tenant_id: tenant,
      organization_id: school,
      user_id: userId,
    });
  };
  joins(W.approverUser, W.schoolA);
  joins(W.approverUser, W.schoolB);
  joins(W.drafterUser, W.schoolA);
  joins(FOREIGN_APPROVER, W.otherSchool, W.otherTenant);

  let seq = 0;
  /** A live nomination as approver-grants stores it; returns its grant id. */
  const name = (
    family: string,
    personId: string,
    school: string = W.schoolA,
    tenant: string = W.tenant,
  ): string => {
    const id = uuid(7000 + seq++);
    table('access_grants').push({
      id,
      tenant_id: tenant,
      organization_id: school,
      scope_kind: 'SCHOOL',
      principal_id: personId,
      role: null,
      delegable: false,
      operations: [`school.named_approver.${family}`],
      status: 'ACTIVE',
      mfa_condition: 'NONE',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    return id;
  };
  const revoke = (grantId: string) =>
    table('access_grant_revocations').push({
      tenant_id: W.tenant,
      organization_id: W.schoolA,
      grant_id: grantId,
    });

  // The approver check reads the database clock and takes advisory locks, and
  // accepts only a transaction client: one without $connect.
  const root: PrismaService = new Proxy(fake.prisma, {
    get(target, property) {
      if (property === '$queryRaw')
        return (query: Prisma.Sql | TemplateStringsArray) => {
          // A tagged call passes the string parts; a built query carries them.
          const text = ('strings' in query ? query.strings : query).join('');
          if (text.includes('clock_timestamp'))
            return Promise.resolve([
              { epoch_ms: Date.now(), isolation: 'read committed' },
            ]);
          // No duty rule is published in this world.
          if (text.includes('public.access_duty_')) return Promise.resolve([]);
          return target.$queryRaw(query);
        };
      if (property === '$executeRaw') return () => Promise.resolve(1);
      if (property === '$transaction')
        return (work: (tx: unknown) => unknown) =>
          target.$transaction(() => Promise.resolve(work(tx)));
      return Reflect.get(target, property) as unknown;
    },
  });
  const tx: object = new Proxy(
    {},
    { get: (_, property) => Reflect.get(root, property) as unknown },
  );

  /** The shipped publisher decision, built for one request's caller. */
  const approversFor = (caller: Caller) =>
    new SchoolNamedApprovers(
      new NamedApproverService(root, {
        user: {
          tenant_id: caller.tenantId ?? W.tenant,
          ...(caller.impersonated
            ? { actorSub: W.otherUser, impersonationSessionId: 'imp-1' }
            : {}),
        },
      }),
    );

  return {
    prisma: root,
    rows: (name_: string) => table(name_).length,
    push: (name_: string, row: Record<string, unknown>) =>
      table(name_).push(row),
    name,
    revoke,
    approversFor,
  };
}

export type RecordWorld = Awaited<ReturnType<typeof recordWorld>>;

/** The request as authentication leaves it. */
export function requestOf(caller: Caller) {
  return {
    user: {
      sub: caller.userId,
      tenant_id: caller.tenantId ?? W.tenant,
      ...(caller.impersonated
        ? { actorSub: W.otherUser, impersonationSessionId: 'imp-1' }
        : {}),
    },
  } as never;
}
