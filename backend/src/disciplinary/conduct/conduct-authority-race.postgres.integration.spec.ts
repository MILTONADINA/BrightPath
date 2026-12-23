// Requires an OWNED, disposable local PostgreSQL database with the complete
// migration chain already replayed; ordinary runs exercise admission only.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { AssignableConductCapability } from './conduct-authority.dto';

function ownedDatabaseUrl(): string {
  const connectionString = process.env.CONDUCT_TEST_DATABASE_URL;
  if (!connectionString)
    throw new Error(
      'CONDUCT_TEST_DATABASE_URL must name an owned local bp_job_conduct_* database',
    );
  const url = new URL(connectionString);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !url.pathname.startsWith('/bp_job_conduct_')
  ) {
    throw new Error('Refusing a non-local or non-job Conduct database');
  }
  return connectionString;
}

if (!process.env.CONDUCT_TEST_DATABASE_URL) {
  describe('Conduct PostgreSQL harness admission', () => {
    it('does not run races without CONDUCT_TEST_DATABASE_URL; refuses ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'CONDUCT_TEST_DATABASE_URL must name an owned local bp_job_conduct_* database',
      );
    });
  });
}

// INV-VERIFY-014: match the invitation re-issue and natural-key lock proofs.
// Register database cases only with the dedicated URL; the real-database runner
// must require both cases (floor 2), never count the admission case as a race.
const describePg = process.env.CONDUCT_TEST_DATABASE_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

async function insert(
  client: Client,
  table: string,
  row: Record<string, unknown>,
) {
  const cols = Object.keys(row);
  await client.query(
    `INSERT INTO public.${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')})`,
    Object.values(row),
  );
}
async function parent(
  client: Client,
  table: string,
  values: Record<string, unknown>,
) {
  const result = await client.query<{
    column_name: string;
    data_type: string;
    character_maximum_length: number | null;
  }>(
    `SELECT column_name,data_type,character_maximum_length FROM information_schema.columns WHERE table_schema='public'
      AND table_name=$1 AND is_nullable='NO' AND column_default IS NULL AND is_generated='NEVER'`,
    [table],
  );
  const row = { ...values };
  for (const c of result.rows)
    if (!(c.column_name in row)) {
      if (c.data_type === 'uuid') row[c.column_name] = randomUUID();
      else if (['text', 'character varying', 'character'].includes(c.data_type))
        row[c.column_name] = 'x';
      else if (
        ['integer', 'smallint', 'bigint', 'numeric'].includes(c.data_type)
      )
        row[c.column_name] = 1;
      else if (c.data_type === 'boolean') row[c.column_name] = true;
      else if (c.data_type.includes('timestamp') || c.data_type === 'date')
        row[c.column_name] = new Date();
      else if (c.data_type === 'jsonb' || c.data_type === 'json')
        row[c.column_name] = '{}';
      else if (c.data_type === 'ARRAY') row[c.column_name] = '{}';
      else
        throw new Error(
          `Missing parent placeholder: ${table}.${c.column_name}`,
        );
    }
  await insert(client, table, row);
}

describePg('Conduct authority against real PostgreSQL', () => {
  it.each<AssignableConductCapability>([
    'conduct_safety_authority',
    'conduct_retention_operator',
  ])(
    'real PostgreSQL independent connections serialize revoke/reinstate for %s and retain both events',
    async (capability) => {
      const connectionString = ownedDatabaseUrl();
      const sql = new Client({ connectionString });
      const first = new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
      });
      const second = new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
      });
      const tenantId = randomUUID(),
        schoolId = randomUUID(),
        actorId = randomUUID(),
        recipientId = randomUUID();
      const policyId = randomUUID(),
        mandateId = randomUUID();
      try {
        await sql.connect();
        await sql.query('SET session_replication_role=replica');
        try {
          await parent(sql, 'tenants', { id: tenantId, slug: `t-${tenantId}` });
          await parent(sql, 'organizations', {
            id: schoolId,
            tenant_id: tenantId,
            type: 'school',
            is_active: true,
            archived_at: null,
          });
          for (const id of [actorId, recipientId]) {
            await parent(sql, 'users', {
              id,
              tenant_id: tenantId,
              status: 'active',
              email: `${id}@example.test`,
            });
            await parent(sql, 'profiles', {
              id,
              tenant_id: tenantId,
              status: 'active',
              email: `${id}@example.test`,
              archived_at: null,
            });
            await parent(sql, 'user_roles', {
              user_id: id,
              tenant_id: tenantId,
              organization_id: schoolId,
              role: 'teacher',
            });
          }
        } finally {
          await sql.query('SET session_replication_role=origin');
        }
        await insert(sql, 'conduct_policy_versions', {
          id: policyId,
          tenant_id: tenantId,
          organization_id: schoolId,
          jurisdiction: 'fixture',
          effective_from: new Date(0),
          allowed_outcome_types: ['support_plan'],
        });
        const family =
          capability === 'conduct_safety_authority' ? 'safety' : 'retention';
        // The school's nomination and its reasoned ISSUED event, as feature 30
        // writes them; the deferred history guard checks both at commit.
        const nomination = {
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
        };
        const from = new Date(0);
        await sql.query('BEGIN');
        await insert(sql, 'access_grants', {
          id: mandateId,
          tenant_id: tenantId,
          organization_id: schoolId,
          principal_id: actorId,
          scope_kind: 'SCHOOL',
          role: null,
          status: 'ACTIVE',
          operations: [`school.named_approver.conduct.${family}_appointments`],
          effective_from: from,
          effective_to: new Date(Date.now() + 365 * 86_400_000),
          granted_by: recipientId,
          grant_key: 'b'.repeat(64),
          ...nomination,
        });
        await parent(sql, 'access_grant_events', {
          tenant_id: tenantId,
          organization_id: schoolId,
          grant_id: mandateId,
          kind: 'ISSUED',
          actor_id: recipientId,
          effective_at: from,
          reason: 'School appointment recorded',
          from_version: null,
          to_version: 1,
          ...nomination,
        });
        await sql.query('COMMIT');
        // Resolved through the container, as one request would resolve them.
        const service = async (client: PrismaClient) => {
          const module = await Test.createTestingModule({
            providers: [
              ConductSafetyAssignmentService,
              NamedApproverService,
              { provide: PrismaService, useValue: client },
            ],
          }).compile();
          const request = ContextIdFactory.create();
          module.registerRequestByContextId(
            { user: { tenant_id: tenantId } },
            request,
          );
          return module.resolve(ConductSafetyAssignmentService, request);
        };
        const a = await service(first);
        const b = await service(second);
        const actor = {
          tenantId,
          principalId: actorId,
          mfaVerified: false,
          impersonated: false,
        };
        const base = {
          organization_id: schoolId,
          policy_version_id: policyId,
          authority_grant_id: mandateId,
          expected_authority_version: 1,
          reason_code: 'school_policy',
        };
        const appointed = await a.appoint(actor, {
          ...base,
          intent_id: randomUUID(),
          expected_version: 0,
          principal_id: recipientId,
          capability,
        });
        const race = await Promise.allSettled([
          a.revoke(actor, appointed.id, {
            ...base,
            intent_id: randomUUID(),
            expected_version: 1,
          }),
          b.reinstate(actor, appointed.id, {
            ...base,
            intent_id: randomUUID(),
            expected_version: 1,
          }),
        ]);
        expect(race[0].status).toBe('fulfilled');
        expect(race[1]).toMatchObject({
          status: 'rejected',
          reason: { status: 409 },
        });
        const restored = await b.reinstate(actor, appointed.id, {
          ...base,
          intent_id: randomUUID(),
          expected_version: 2,
        });
        expect(restored).toEqual({ id: appointed.id, version: 3 });
        const scope = { tenant_id: tenantId, organization_id: schoolId };
        expect(
          await first.conduct_safety_assignments.findFirst({
            where: { ...scope, id: appointed.id },
          }),
        ).toMatchObject({ version: 3, revoked_at: null });
        const events = await first.conduct_authority_events.findMany({
          where: { ...scope, assignment_id: appointed.id },
          orderBy: { to_version: 'asc' },
          take: 100,
        });
        expect(
          events.map((e) => [e.kind, e.from_version, e.to_version]),
        ).toEqual([
          [`${family}.appoint`, 0, 1],
          [`${family}.revoke`, 1, 2],
          [`${family}.reinstate`, 2, 3],
        ]);
        expect(
          await first.audit_logs.count({
            where: {
              tenant_id: tenantId,
              school_id: schoolId,
              resource_id: appointed.id,
            },
          }),
        ).toBe(3);
      } finally {
        await Promise.all([
          first.$disconnect(),
          second.$disconnect(),
          sql.end(),
        ]);
      }
    },
    60_000,
  );
});
