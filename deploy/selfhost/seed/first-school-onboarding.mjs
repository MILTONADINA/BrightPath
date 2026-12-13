// INV-AUTHZ-170 / OWNER-INVITE-002: one in-memory owner-custody handoff.
// The response is the ONLY link source; no file, mailbox, database or logger.
const COMPLETED = 'Your password is set. Sign in with your new password.';
const refused = () => new Error('First-school onboarding did not complete; preserve the intent and reconcile through the authorized invitation journey.');

export function invitationSetupToken(response, portalOrigin) {
  const body = response?.json?.data ?? response?.json;
  if (response?.status !== 201 || body?.link_shown !== true || typeof body.setup_link !== 'string') throw refused();
  let link;
  try { link = new URL(body.setup_link); } catch { throw refused(); }
  const expected = new URL(portalOrigin);
  const fragment = new URLSearchParams(link.hash.slice(1));
  if (link.protocol !== 'https:' || link.origin !== expected.origin ||
      link.pathname !== '/accept' || link.search || link.username || link.password ||
      fragment.getAll('t').length !== 1 || fragment.getAll('purpose').length !== 1 ||
      fragment.get('purpose') !== 'setup' || [...fragment.keys()].some((name) => !['t', 'purpose'].includes(name))) throw refused();
  const token = fragment.get('t');
  if (!/^[0-9a-f]{64}$/.test(token ?? '')) throw refused();
  return token;
}

/**
 * Acceptance-smoke driver shared by the synthetic seed and owner rehearsal.
 * request is the same-origin BFF transport; operator is its authenticated,
 * AAL2/recently elevated client. It never logs a request, response or link.
 * signIn must establish a FRESH invitee session; setup does not issue one.
 */
export async function firstSchoolOnboarding({
  operator, request, signIn, portalOrigin, tenantId, schoolId, email, password,
  issueIntentId, setupIntentId, sameOrigin = {},
}) {
  const invitation = await operator.request('POST', `/api/v1/platform/tenants/${tenantId}/administrator-invitations`, {
    headers: operator.write(),
    body: { intent_id: issueIntentId, leaf_school_id: schoolId, contact_email: email },
  });
  const token = invitationSetupToken(invitation, portalOrigin);
  const setup = await request('POST', '/api/v1/auth/web-session/setup/complete', {
    headers: sameOrigin,
    body: { token, contact_email: email, new_password: password, intent_id: setupIntentId },
  });
  if (setup.status !== 200 || (setup.json?.data ?? setup.json)?.message !== COMPLETED) throw refused();
  const session = await signIn(email, password);
  const status = await session.request('GET', '/api/v1/auth/web-session/status', { headers: sameOrigin });
  const statusBody = status.json?.data ?? status.json;
  if (status.status !== 200 || !session.cookie || !session.csrf ||
      statusBody?.csrfToken !== session.csrf || typeof statusBody?.principal?.userId !== 'string' ||
      statusBody.principal.tenantId !== tenantId) throw refused();
  const body = invitation.json?.data ?? invitation.json;
  return { session, invitationId: body.id };
}
