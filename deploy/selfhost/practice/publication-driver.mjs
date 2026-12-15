import { randomBytes, randomUUID } from 'node:crypto';
import { firstSchoolOnboarding } from '../seed/first-school-onboarding.mjs';

const control = '/api/v1/release-authority';
const data = r => r.json?.data ?? r.json;
function requireResult(r, status, state) {
  if (r.status !== status || (state && data(r)?.state !== state) || data(r)?.outcome === 'INDETERMINATE') {
    throw new Error(`PRACTICE_SERVED_REFUSAL status=${r.status} code=${r.json?.error?.code ?? r.json?.code ?? 'none'}`);
  }
  return data(r);
}

/** Served effects only. bind computes digests with the installed backend;
 * elevate must obtain a NEW operation-bound step-up on every invocation.
 * document reads public signed generation-time inputs, never signing keys.
 */
// The lookup step-up binds the intent id as its idempotency key and the server
// accepts only sha256:<64 hex> keys, so a read-back intent must have that shape.
const READABLE_INTENT = /^sha256:[0-9a-f]{64}$/;
const readableIntent = () => `sha256:${randomBytes(32).toString('hex')}`;
// Checked before any control act, so an unreadable intent never commits an
// effect whose outcome could then not be read back.
const readable = (id) => {
  if (typeof id !== 'string' || !READABLE_INTENT.test(id)) throw new Error('PRACTICE_INTENT_NOT_READABLE');
  return id;
};

export function publicationDriver({ operator, elevate, bind, document, actor, intent = readableIntent }) {
  const write = (method, path, body) => operator.request(method, path, { headers: operator.write(), body });
  const fresh = async (kind, body) => {
    const binding = await bind(kind, body);
    await elevate('PLATFORM_RELEASE_CONTROL', `control-plane:release-authority.${kind}`, binding);
  };
  const readback = async (id, expected) => {
    await fresh('lookup', { intent_id: readable(id) });
    requireResult(await write('GET', `${control}/intents/${id}`), 200, expected);
  };
  const admit = async (name, kind = 'admit-profile') => {
    const body = { intent_id: readable(intent()), request_id: randomUUID(), actor_ref: actor, document: document(name) };
    await fresh(kind, body);
    requireResult(await write('POST', `${control}/manifests/${kind}`, body), 201);
    // The backend audits a profile admission as DISABLED; only an artifact
    // admission reads back ADMITTED (auditAdmission in the admission service).
    await readback(body.intent_id, kind === 'admit-artifact' ? 'ADMITTED' : 'DISABLED');
  };
  const transition = async (name, from, to, version, receiptName) => {
    const signed = JSON.parse(document(name));
    const ownerReceipt = receiptName ? document(receiptName) : null;
    const receipt = ownerReceipt ? JSON.parse(ownerReceipt).body : null;
    const identity = await bind('manifest-identity', { document: document(name) });
    const body = {
      ...identity, from, to, expected_row_version: version,
      intent_id: readable(receipt?.intent_id ?? intent()), request_id: randomUUID(), actor_ref: actor,
      owner_act: to === 'REVOKED' ? 'EMERGENCY_DISABLE' : 'OWNER_SESSION',
      ...(ownerReceipt ? { owner_receipt: ownerReceipt } : {}),
    };
    if (signed.body.cohort && to !== 'STAGED') throw new Error('PRACTICE_COHORT_MUST_STAY_STAGED');
    await fresh('transition', body);
    requireResult(await write('POST', `${control}/manifests/transitions`, body), 200, to);
    await readback(body.intent_id, to);
  };
  return {
    // A fresh boot already admitted the artifact. A later artifact uses this
    // same served route; do not silently accept an arbitrary admission refusal.
    admitArtifact: () => admit('artifact-manifest.json', 'admit-artifact'),
    async recover(body) {
      if (body.actor_ref !== actor || typeof body.owner_receipt !== 'string' || typeof body.anti_rollback_receipt !== 'string') throw new Error('PRACTICE_RECOVERY_RECEIPTS_REQUIRED');
      readable(body.intent_id);
      await fresh('recover', body);
      requireResult(await write('POST', `${control}/manifests/recover`, body), 200, body.to);
      await readback(body.intent_id, body.to);
    },
    async publication() {
      await admit('publication-profile.signed.json');
      await transition('publication-profile.signed.json', 'DISABLED', 'STAGED', 1, 'publication-widen-stage.signed.json');
      // Terminalize only through the served owner act. Signed boot bytes and
      // the exact-three bootstrap contract are never rewritten or widened.
      await transition('baseline-profile.json', 'ENABLED', 'REVOKED', 1);
      await transition('publication-profile.signed.json', 'STAGED', 'ENABLED', 2, 'publication-widen-enable.signed.json');
    },
    async cohort() {
      await admit('school-profile.signed.json');
      await transition('school-profile.signed.json', 'DISABLED', 'STAGED', 1, 'school-widen.signed.json');
    },
    async provision(body) {
      await elevate('PLATFORM_TENANT_LIFECYCLE', 'control-plane:platform.tenant.provision', await bind('provision', body));
      const result = requireResult(await write('POST', '/api/v1/platform/tenants/provision', body), 201);
      // The lookup may be unlisted; the authorized readback is SAME intent,
      // SAME semantic input with a fresh operation-bound proof, never a new id.
      await elevate('PLATFORM_TENANT_LIFECYCLE', 'control-plane:platform.tenant.provision', await bind('provision', body));
      const replay = requireResult(await write('POST', '/api/v1/platform/tenants/provision', body), 201);
      if (!result.tenant_id || replay.tenant_id !== result.tenant_id || JSON.stringify(replay.organization_ids) !== JSON.stringify(result.organization_ids)) throw new Error('PRACTICE_PROVISION_READBACK_MISMATCH');
      return result;
    },
    async onboarding(options) {
      await elevate('PLATFORM_ROLE_GRANT');
      return firstSchoolOnboarding({ ...options, operator });
    },
  };
}
