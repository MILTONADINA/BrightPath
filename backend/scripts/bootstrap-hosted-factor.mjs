import { randomUUID } from 'node:crypto';

const refuse = () => { throw new Error('HOSTED_BOOTSTRAP_REFUSED'); };

// INV-AUTHZ-151: provider state, not a caller's assertion of verification.
// Lock ALL of this user's verified TOTP candidates and require exactly the named
// one. Never read the provider's TOTP secret or invent browser enrolment custody.
export async function verifiedBootstrapFactor(db, { subject, factorId }) {
  const factors = await db.query(
    `SELECT id FROM auth.mfa_factors
     WHERE user_id = $1::uuid AND factor_type = 'totp' AND status = 'verified'
     FOR UPDATE`,
    [subject],
  );
  if (factors.rows.length !== 1 || factors.rows[0].id !== factorId) refuse();
  const prior = await db.query(
    'SELECT id FROM public.mfa_factor_bindings WHERE user_id = $1::uuid FOR UPDATE',
    [subject],
  );
  if (prior.rows.length !== 0) refuse();
  return factors.rows[0].id;
}

export async function bindBootstrapFactor(db, subject, factorId, reasonDigest) {
  const id = randomUUID();
  await db.query(
    `INSERT INTO public.mfa_factor_bindings
     (id, user_id, provider_factor_id, status, provenance, activated_at)
     VALUES ($1::uuid, $2::uuid, $3, 'ACTIVE', 'BOOTSTRAP', now())`,
    [id, subject, factorId],
  );
  await db.query(
    `INSERT INTO public.control_plane_audit_facts
     (action, resource_type, resource_id, outcome_code, actor_id, details)
     VALUES ('access.mfa_factor_binding.bootstrapped', 'mfa_factor_binding', $1::uuid,
       'BOOTSTRAPPED', NULL, $2::jsonb)`,
    [id, JSON.stringify({ channel: 'hosted_bootstrap_cli', reason_digest: reasonDigest })],
  );
  const check = await db.query(
    `SELECT id FROM public.mfa_factor_bindings WHERE id = $1::uuid
     AND user_id = $2::uuid AND provider_factor_id = $3 AND status = 'ACTIVE'
     AND provenance = 'BOOTSTRAP'`,
    [id, subject, factorId],
  );
  if (check.rows.length !== 1) refuse();
  return id;
}
