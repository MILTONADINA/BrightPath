require('ts-node/register/transpile-only');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const { countUnrevokedLiveGrants } = require('./principal-exit-fence.helper');

async function main() {
  const root = resolve(__dirname, '../../..');
  const { replayChain } = await import(
    resolve(root, 'scripts/lib/pglite-whole-chain-replay.mjs')
  );
  const { db, files, failures } = await replayChain(
    resolve(root, 'supabase/migrations'),
  );
  try {
    const tenant = randomUUID();
    const otherTenant = randomUUID();
    const principal = randomUUID();
    const actor = randomUUID();
    const now = new Date('2026-11-29T12:00:00Z');
    for (const id of [tenant, otherTenant]) {
      await db.query(
        `INSERT INTO public.tenants (id, name, type, slug, country_code)
        VALUES ($1::uuid, 'Count fixture', 'school', $1::uuid::text, 'KE')`,
        [id],
      );
    }
    const school = async (tenantId) => {
      const id = randomUUID();
      await db.transaction(async (tx) => {
        await tx.query(
          `INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
          VALUES ($1, $2, 'Count school', 'school', true)`,
          [id, tenantId],
        );
        await tx.query(
          `INSERT INTO public.schools (tenant_id, organization_id, name, type, level)
          VALUES ($1, $2, 'Count school', 'k12', 'secondary')`,
          [tenantId, id],
        );
      });
      return id;
    };
    const firstSchool = await school(tenant);
    const secondSchool = await school(tenant);
    const foreignSchool = await school(otherTenant);
    const grant = async ({
      tenantId = tenant,
      schoolId = firstSchool,
      subject = principal,
      status = 'ACTIVE',
      expires = null,
      revoked = false,
    } = {}) => {
      const id = randomUUID();
      await db.query(
        `INSERT INTO public.access_grants
        (id, tenant_id, scope_kind, organization_id, principal_id, operations,
         effective_from, effective_to, status, granted_by, intent_id, request_digest, grant_key)
        VALUES ($1, $2, 'SCHOOL', $3, $4, ARRAY['fixture.read'],
          '2026-01-01T00:00:00Z', $5, $6, $7, $8, $9, $10)`,
        [
          id,
          tenantId,
          schoolId,
          subject,
          expires,
          status,
          actor,
          randomUUID(),
          'a'.repeat(64),
          id,
        ],
      );
      if (revoked) {
        await db.query(
          `INSERT INTO public.access_grant_revocations
          (tenant_id, organization_id, grant_id, revoked_by, revoked_at, intent_id, request_digest)
          VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [tenantId, schoolId, id, actor, now, randomUUID(), 'b'.repeat(64)],
        );
      }
    };
    await grant();
    await grant({ schoolId: secondSchool, expires: '2026-12-01T00:00:00Z' });
    await grant({ revoked: true });
    await grant({ expires: now });
    await grant({ expires: '2026-11-28T00:00:00Z' });
    await grant({ status: 'REVOKED' });
    await grant({ status: 'SUPERSEDED' });
    await grant({ tenantId: otherTenant, schoolId: foreignSchool });
    await grant({ subject: randomUUID() });
    const remaining = await db.transaction((conn) =>
      countUnrevokedLiveGrants(
        {
          $queryRaw: (parts, ...values) =>
            conn
              .query(
                parts
                  .map(
                    (part, i) => part + (i < values.length ? `$${i + 1}` : ''),
                  )
                  .join(''),
                values,
              )
              .then((result) => result.rows),
        },
        { tenant_id: tenant, principal_id: principal },
        now,
      ),
    );
    process.stdout.write(
      JSON.stringify({ migrations: files.length, failures, remaining }),
    );
  } finally {
    await db.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
