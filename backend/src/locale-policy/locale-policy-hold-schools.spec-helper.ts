/**
 * The people of a school as the approvers panel stores them: a proven member,
 * and where named, the stored nomination of `privacy.legal_hold`.
 */
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { approverOperation } from '../approver-grants/approver-families';
import type { HttpWorld } from './locale-policy-http.spec-helper';

export interface School {
  tenantId: string;
  organizationId: string;
}

export function holdSchools(world: () => HttpWorld) {
  /** The stored nomination and its issue fact, as the approvers panel writes them. */
  async function nominate(school: School, id: string) {
    const [intentId, by] = [randomUUID(), randomUUID()];
    const from = new Date(Date.now() - 3_600_000);
    const digest = id.replace(/-/g, '').padEnd(64, '0');
    await world().db.prisma.$transaction(async (tx) => {
      const row = await tx.access_grants.create({
        data: {
          principal_id: id,
          tenant_id: school.tenantId,
          organization_id: school.organizationId,
          scope_kind: 'SCHOOL',
          operations: [approverOperation('privacy.legal_hold')],
          effective_from: from,
          effective_to: new Date(Date.now() + 86_400_000),
          status: 'ACTIVE',
          granted_by: by,
          intent_id: intentId,
          request_digest: digest,
          grant_key: digest,
        },
      });
      await tx.access_grant_events.create({
        data: {
          tenant_id: school.tenantId,
          organization_id: school.organizationId,
          grant_id: row.id,
          kind: 'ISSUED',
          to_version: 1,
          effective_at: from,
          actor_id: by,
          intent_id: intentId,
          request_digest: digest,
          reason: 'synthetic school decision',
        },
      });
    });
  }

  /** A nomination is append-only: it ends by a revocation fact and its event. */
  async function end(tx: Prisma.TransactionClient, id: string) {
    const row = await tx.access_grants.findFirstOrThrow({
      where: { principal_id: id },
    });
    const fact = {
      tenant_id: row.tenant_id!,
      organization_id: row.organization_id!,
      grant_id: row.id,
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      reason: 'synthetic end',
    };
    const [by, at] = [randomUUID(), new Date()];
    await tx.access_grant_revocations.create({
      data: { ...fact, revoked_by: by, revoked_at: at },
    });
    await tx.access_grant_events.create({
      data: {
        ...fact,
        kind: 'REVOKED',
        from_version: 1,
        to_version: 2,
        effective_at: at,
        actor_id: by,
      },
    });
  }
  const ended = (id: string) =>
    world().db.prisma.$transaction((tx) => end(tx, id));

  /** A proven member of the school; `named` adds the stored nomination. */
  async function person(school: School, named: boolean) {
    const id = randomUUID();
    await world().db.seedPeople([id]);
    await world().db.sql('SET session_replication_role = replica');
    await world().db.sql(
      `INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, `${id}@example.invalid`],
    );
    await world().db.sql(
      `INSERT INTO public.profiles (id, status, email, tenant_id)
       VALUES ($1, 'active', $2, $3)
       ON CONFLICT (id) DO UPDATE SET status = 'active', tenant_id = $3`,
      [id, `${id}@example.invalid`, school.tenantId],
    );
    await world().db.sql(
      `INSERT INTO public.user_roles (user_id, role, tenant_id, organization_id)
       VALUES ($1, 'teacher', $2, $3)`,
      [id, school.tenantId, school.organizationId],
    );
    await world().db.sql('SET session_replication_role = DEFAULT');
    if (named) await nominate(school, id);
    await world().prove(id, `session-${id}`);
    return id;
  }

  async function school() {
    const s = await world().db.seedSchool();
    const [placer, publisher] = [await person(s, true), await person(s, true)];
    return { ...s, placer, publisher };
  }

  return { nominate, end, ended, person, school };
}
