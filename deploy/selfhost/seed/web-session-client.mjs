// INV-SEC-217: ceremony responses may rotate the opaque handle without projecting
// a CSRF proof. Adopt Set-Cookie first, then derive the new proof from status.
// One instance per principal; do not issue concurrent requests on one session.
export function webSessionClient(transport, sameOrigin = {}, initial = {}) {
  const session = { cookie: '', csrf: '', ...initial };
  session.write = () => ({ ...sameOrigin, Cookie: session.cookie, 'x-bp-csrf': session.csrf });

  function adopt(response) {
    const lines = response.headers?.['set-cookie'] ?? [];
    const cookies = typeof lines === 'string' ? [lines] : lines;
    let rotated = false;
    for (const line of cookies) {
      if (!line.startsWith('__Host-bp_session=')) continue;
      const cookie = line.split(';')[0];
      const changed = cookie !== session.cookie;
      rotated = rotated || changed;
      session.cookie = /;\s*Max-Age=0(?:;|$)/i.test(line) || cookie === '__Host-bp_session=' ? '' : cookie;
      // Never retain a proof bound to a superseded (or deleted) handle.
      if (changed || !session.cookie) session.csrf = '';
    }
    const data = response.json?.data ?? response.json;
    if (typeof data?.csrfToken === 'string' && session.cookie) session.csrf = data.csrfToken;
    return rotated;
  }

  session.request = async (method, path, { headers = {}, body } = {}) => {
    const response = await transport(method, path, {
      headers: { ...headers, ...session.write() }, body,
    });
    const rotated = adopt(response);
    if (rotated && session.cookie && !session.csrf) {
      const status = await transport('GET', '/api/v1/auth/web-session/status', {
        headers: { ...sameOrigin, Cookie: session.cookie },
      });
      adopt(status);
      if (status.status !== 200 || !session.csrf) {
        session.csrf = '';
        throw new Error(`rotated session status answered ${status.status} without a CSRF proof`);
      }
    }
    return response;
  };
  return session;
}
