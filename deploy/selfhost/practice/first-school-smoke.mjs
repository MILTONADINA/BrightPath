import { createHmac, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';

// RFC 6238, SHA-1, six digits; enrolment material never leaves this process.
export function smokeTotp(value, now = Date.now()) {
  let bits = '';
  for (const c of value.toUpperCase().replace(/=+$/, '')) {
    const digit = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c);
    if (digit < 0) throw new Error('TOTP_ENCODING_INVALID');
    bits += digit.toString(2).padStart(5, '0');
  }
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const hash = createHmac('sha1', bytes).update(counter).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}

/** Empty-school smoke, not a seed. Missing product operations are explicit gaps.
 * schoolId/schemaVariantId are public, previously observed provisioning/admission
 * references, never generated substitutes. This driver creates synthetic values only.
 */
export async function firstSchoolSmoke({
  baseUrl,
  email,
  password,
  schoolId,
  schemaVariantId,
  output = console.log,
  now = Date.now,
  sleep = wait,
}) {
  const origin = new URL(baseUrl);
  if (
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.pathname !== '/' ||
    (origin.protocol !== 'https:' &&
      !(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname)))
  ) {
    throw new Error('SMOKE_ORIGIN_INVALID');
  }
  const privateValues = [email, password];
  let cookie = '',
    csrf = '';
  const remember = (value) => {
    if (typeof value === 'string' && value) privateValues.push(value);
    return value;
  };
  const safeCode = (code) =>
    typeof code === 'string' &&
    /^[A-Z][A-Z0-9_.-]{0,119}$/.test(code) &&
    !privateValues.some((value) => code.includes(value))
      ? code
      : 'REDACTED_OR_ABSENT';
  const line = (name, status) => output(`STEP14 ${name} ${status}`);
  function ensure(condition) {
    if (!condition) throw new Error('RESPONSE_MISMATCH');
  }
  async function request(name, method, path, body, expected = 200, check = () => {}) {
    let response;
    try {
      response = await fetch(new URL(path, origin), {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        headers: {
          Origin: origin.origin,
          'Content-Type': 'application/json',
          'Sec-Fetch-Site': 'same-origin',
          'Sec-Fetch-Mode': 'cors',
          'Sec-Fetch-Dest': 'empty',
          ...(cookie ? { Cookie: cookie } : {}),
          ...(method !== 'GET' && csrf ? { 'X-BP-CSRF': csrf } : {}),
          ...(body?.intent_id ? { 'Idempotency-Key': body.intent_id } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      line(name, 'REFUSED status=0 code=TRANSPORT_FAILED');
      throw new Error('SMOKE_STOP');
    }
    const json = await response.json().catch(() => null);
    const data = json?.data ?? json;

    for (const value of response.headers.getSetCookie()) {
      if (value.startsWith('__Host-bp_session=')) cookie = remember(value.split(';')[0]);
    }
    if (data?.csrfToken) csrf = remember(data.csrfToken);
    if (response.status !== expected) {
      line(
        name,
        `REFUSED status=${response.status} code=${safeCode(json?.error?.code ?? json?.code)}`
      );
      throw new Error('SMOKE_STOP');
    }
    try {
      check(data);
    } catch {
      line(name, `REFUSED status=${response.status} code=RESPONSE_MISMATCH`);
      throw new Error('SMOKE_STOP');
    }
    line(name, `PASS status=${response.status}`);
    return data;
  }
  await request('login', 'POST', '/api/v1/auth/web-session/login', { email, password }, 200, () =>
    ensure(cookie && csrf)
  );
  await request(
    'administrator-session',
    'GET',
    '/api/v1/auth/web-session/status',
    undefined,
    200,
    (d) => ensure(d?.principal?.tenantId && d.principal.userId && !d.principal.mustChangePassword)
  );
  const factor = await request(
    'mfa-enroll',
    'POST',
    '/api/v1/auth/web-session/mfa/enroll',
    { intent_id: randomUUID() },
    200,
    (d) => ensure(d?.factor_ref && d?.otpauth_uri)
  );
  let material;
  try {
    remember(factor.otpauth_uri);
    material = remember(new URL(factor.otpauth_uri).searchParams.get('secret'));
    ensure(material);
    smokeTotp(material, now());
  } catch {
    line('mfa-material', 'REFUSED status=200 code=RESPONSE_MISMATCH');
    throw new Error('SMOKE_STOP');
  }
  const proof = () => ({
    factor_ref: factor.factor_ref,
    code: remember(smokeTotp(material, now())),
  });
  await request('mfa-verify', 'POST', '/api/v1/auth/web-session/mfa/verify', proof(), 200, (d) =>
    ensure(d?.status === 'ACTIVATED' && d.sessions_revoked === false)
  );
  // Providers refuse reuse of the enrolment verification's time-step.
  await sleep(30000 - (now() % 30000) + 1000);
  await request(
    'mfa-challenge',
    'POST',
    '/api/v1/auth/web-session/mfa/challenge',
    proof(),
    200,
    (d) => ensure(d?.status === 'VERIFIED')
  );
  await request('mfa-readback', 'GET', '/api/v1/auth/web-session/status', undefined, 200, (d) =>
    ensure(d?.principal?.assurance === 'aal2' && !d.principal.mfaRequired)
  );

  line('academic-year', 'GAP no-catalogued-year-create');
  line('calendar', 'GAP requires-existing-academic-year');
  if (schoolId && schemaVariantId) {
    const query = `?organization_id=${encodeURIComponent(schoolId)}`;
    const current = await request(
      'level-date',
      'GET',
      `/api/v1/academic/level-structures/in-force${query}`,
      undefined,
      200,
      (d) => ensure(/^\d{4}-\d{2}-\d{2}$/.test(d?.on_date))
    );
    if (current.version) {
      line('level', 'GAP existing-structure-not-overwritten');
    } else {
      const levels = [{ code: 'smoke_1', name: 'Synthetic smoke level', ordinal: 1 }];
      const created = await request(
        'level-create',
        'POST',
        '/api/v1/academic/level-structures',
        {
          intent_id: randomUUID(),
          organization_id: schoolId,
          schema_variant_id: schemaVariantId,
          effective_from: current.on_date,
          levels,
        },
        201,
        (d) => ensure(d?.id && d.organization_id === schoolId)
      );
      await request(
        'level-readback',
        'GET',
        `/api/v1/academic/level-structures/in-force${query}`,
        undefined,
        200,
        (d) =>
          ensure(
            d?.version?.id === created.id &&
              d.version.organization_id === schoolId &&
              d.version.schema_variant_id === schemaVariantId &&
              d.version.levels?.length === 1 &&
              levels.every((l) => Object.entries(l).every(([k, v]) => d.version.levels[0][k] === v))
          )
      );
    }
  } else line('level', 'GAP requires-observed-school-and-admitted-schema-variant');
  line('class', 'GAP cohort-publication-requires-published-calendar');
  line('learner', 'GAP no-catalogued-learner-create');
  line('enrolment', 'GAP batch-and-membership-operations-require-existing-learner-and-cohort');
  const configuration = {
    sessions: [{ id: 'smoke' }],
    statuses: ['PRESENT'],
    correction_window_days: 0,
  };
  const policy = await request(
    'attendance-policy-draft',
    'POST',
    '/api/v1/attendance/policies',
    {
      intent_id: randomUUID(),
      configuration,
    },
    201,
    (d) => ensure(d?.id && Number.isInteger(d.version_no) && d.status === 'draft')
  );
  await request(
    'attendance-policy-publish',
    'POST',
    `/api/v1/attendance/policies/${encodeURIComponent(policy.id)}/publish`,
    {
      intent_id: randomUUID(),
      base_version: policy.version_no,
    },
    201,
    (d) =>
      ensure(
        d?.id === policy.id &&
          d.status === 'published' &&
          isDeepStrictEqual(d.configuration, configuration)
      )
  );
  await request(
    'attendance-policy-readback',
    'GET',
    '/api/v1/attendance/policies/current',
    undefined,
    200,
    (d) =>
      ensure(
        d?.id === policy.id &&
          d.status === 'published' &&
          isDeepStrictEqual(d.configuration, configuration)
      )
  );
  line('attendance-mark', 'GAP configured-session-and-commit-require-enrolled-class');
  line('attendance-readback', 'GAP roster-read-requires-configured-session');
  line('first-school', 'NOT_REACHED product-gaps');
  return { status: 'NOT_REACHED', exitCode: 2 };
}

// The caller pipes JSON from memory, never a credential file or argv password.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    let input = '';
    for await (const chunk of process.stdin) {
      input += chunk;
      if (input.length > 8192) throw new Error('INPUT_TOO_LARGE');
    }
    const { email, password } = JSON.parse(input);
    if (typeof email !== 'string' || !email || typeof password !== 'string' || !password)
      throw new Error('INPUT_INVALID');
    const result = await firstSchoolSmoke({
      baseUrl: process.argv[2],
      schoolId: process.argv[3],
      schemaVariantId: process.argv[4],
      email,
      password,
    });
    process.exitCode = result.exitCode;
  } catch {
    console.error('STEP14 driver STOP');
    process.exitCode = 1;
  }
}
