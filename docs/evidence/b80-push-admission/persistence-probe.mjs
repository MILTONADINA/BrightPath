// Offline persistence receipt for push admission's reused denial audit writer.
// Run from the repository root with: node docs/evidence/b80-push-admission/persistence-probe.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const backend = new URL('../../../backend/', import.meta.url);
const require = createRequire(new URL('package.json', backend));
require('ts-node').register({
  transpileOnly: true,
  project: fileURLToPath(new URL('tsconfig.json', backend)),
});
const { recordProviderAdmissionDenial } = require(fileURLToPath(new URL(
  'src/communication/communication-provider-admission.helper.ts', backend,
)));
const tenantId = '11111111-1111-4111-8111-111111111111';
const organizationId = '22222222-2222-4222-8222-222222222222';
const { db, files, failures } = await replayChain(fileURLToPath(new URL(
  '../../../supabase/migrations/', import.meta.url,
)));
try {
  assert.deepEqual(failures, []);
  console.log(`PUSH PERSISTENCE: replayed ${files.length} migrations; failures=0`);
  await db.query(`INSERT INTO public.tenants(id,name,type,slug,country_code)
    VALUES ($1,'Push fixture','school','push-fixture','KE')`, [tenantId]);
  // Catch stale fixtures before using one: school organizations and their
  // school profiles are an atomic pair in the committed migration chain.
  await assert.rejects(db.query(`INSERT INTO public.organizations(id,tenant_id,name,type)
    VALUES ($1,$2,'Unpaired fixture','school')`, [organizationId, tenantId]),
  /non-group organization must have exactly one school profile/);
  console.log('PUSH FIXTURE CHECK PASS: unpaired school fixture refused');
  await db.query(`WITH org AS (
    INSERT INTO public.organizations(id,tenant_id,name,type)
    VALUES ($1,$2,'Push school','school') RETURNING id
  ) INSERT INTO public.schools(tenant_id,organization_id,name)
    SELECT $2,id,'Push school' FROM org`, [organizationId, tenantId]);
  await recordProviderAdmissionDenial({
    audit_logs: {
      create: async ({ data }) => db.query(`INSERT INTO public.audit_logs
        (tenant_id,school_id,user_id,action,resource_type,resource_id,status,changes)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`, [
        data.tenant_id, data.school_id, data.user_id, data.action,
        data.resource_type, data.resource_id, data.status, JSON.stringify(data.changes),
      ]),
    },
  }, {
    tenantId, organizationId, actorId: null, family: 'MESSAGING', operation: 'PUSH',
    reason: 'operation_not_admitted',
  });
  const { rows } = await db.query(`SELECT tenant_id,school_id,user_id,action,
    resource_type,resource_id,status,changes FROM public.audit_logs
    WHERE tenant_id=$1 AND action='operation.admission.denied'`, [tenantId]);
  assert.deepEqual(rows, [{
    tenant_id: tenantId, school_id: organizationId, user_id: null,
    action: 'operation.admission.denied', resource_type: 'provider_operation',
    resource_id: null, status: 'operation_not_admitted',
    changes: { operation: 'MESSAGING:PUSH', decision_id: null },
  }]);
  console.log('PUSH PERSISTENCE PASS: real denial writer persisted and read back one payload-free MESSAGING:PUSH audit row');
} finally {
  await db.close();
}
