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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The only stdout shapes this smoke prints. A caller forwards nothing else. */
export const STEP14_LINE =
  /^STEP14 (?:[a-z0-9-]{1,40} (?:PASS status=\d{3}|REFUSED status=\d{1,3} code=[A-Z][A-Z0-9_.-]{0,119}|GAP [a-z0-9-]{1,80})|verdict (?:PASS scope=[a-z0-9-]{1,80} gaps=\d{1,3}|FAIL at=[a-z0-9-]{1,40}))$/;
export const STEP14_ACCEPTANCE = 'administrator-aal2-tenant-school-read-school-write';

/** Step-14 evidence kept from untrusted child stdout: exact shapes only, and
 * never a line that contains a private value. */
export function step14Evidence(stdout, privateValues = []) {
  return String(stdout ?? '')
    .split('\n')
    .filter((line) => STEP14_LINE.test(line))
    .filter((line) => !privateValues.some((value) => value && line.includes(value)));
}

/** CLI: `<baseUrl> --tenant <uuid> --school <uuid> [--schema-variant <uuid>]`. */
export function parseSmokeArgs(argv) {
  const [baseUrl, ...rest] = argv;
  const names = { '--tenant': 'tenantId', '--school': 'schoolId', '--schema-variant': 'schemaVariantId' };
  const out = { baseUrl };
  if (!baseUrl || baseUrl.startsWith('--')) throw new Error('SMOKE_ARGUMENT_REFUSED');
  for (let i = 0; i < rest.length; i += 2) {
    const name = names[rest[i]];
    if (!name || out[name] !== undefined || !UUID.test(rest[i + 1] ?? '')) throw new Error('SMOKE_ARGUMENT_REFUSED');
    out[name] = rest[i + 1];
  }
  if (!out.tenantId || !out.schoolId) throw new Error('SMOKE_ARGUMENT_REFUSED');
  return out;
}

/** Empty-school acceptance smoke, not a seed. Its verdict is PASS only when the
 * invited administrator signs in, reaches AAL2 in the provisioned tenant, reads
 * the provisioned leaf school and performs one school write (attendance policy
 * draft + publish) whose served response matches. Any refusal is FAIL. Missing
 * product operations are explicit GAP lines outside that acceptance.
 * tenantId/schoolId come from the provisioning result; schemaVariantId is an
 * optional independently admitted variant. None is ever a generated substitute.
 */
export async function firstSchoolSmoke({
  baseUrl,
  email,
  password,
  tenantId,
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
  if (!UUID.test(tenantId ?? '') || !UUID.test(schoolId ?? '') || (schemaVariantId !== undefined && !UUID.test(schemaVariantId)))
    throw new Error('SMOKE_INPUTS_REQUIRED');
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
  let gaps = 0;
  const gap = (name, reason) => {
    gaps += 1;
    line(name, `GAP ${reason}`);
  };
  const stop = (name, status) => {
    line(name, status);
    output(`STEP14 verdict FAIL at=${name}`);
    throw new Error('SMOKE_STOP');
  };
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
      stop(name, 'REFUSED status=0 code=TRANSPORT_FAILED');
    }
    const json = await response.json().catch(() => null);
    const data = json?.data ?? json;

    for (const value of response.headers.getSetCookie()) {
      if (value.startsWith('__Host-bp_session=')) cookie = remember(value.split(';')[0]);
    }
    if (data?.csrfToken) csrf = remember(data.csrfToken);
    if (response.status !== expected) {
      stop(name, `REFUSED status=${response.status} code=${safeCode(json?.error?.code ?? json?.code)}`);
    }
    try {
      check(data);
    } catch {
      stop(name, `REFUSED status=${response.status} code=RESPONSE_MISMATCH`);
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
    (d) =>
      ensure(
        d?.principal?.tenantId === tenantId && d.principal.userId && !d.principal.mustChangePassword
      )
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
    stop('mfa-material', 'REFUSED status=200 code=RESPONSE_MISMATCH');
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

  gap('academic-year', 'no-catalogued-year-create');
  gap('calendar', 'requires-existing-academic-year');
  // School read with the provisioned leaf: part of the acceptance.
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
    gap('level', 'existing-structure-not-overwritten');
  } else if (!schemaVariantId) {
    gap('level', 'requires-admitted-schema-variant');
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
  gap('class', 'cohort-publication-requires-published-calendar');
  gap('learner', 'no-catalogued-learner-create');
  gap('enrolment', 'batch-and-membership-operations-require-existing-learner-and-cohort');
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
  gap('attendance-policy-readback', 'no-catalogued-policy-read');
  gap('attendance-mark', 'configured-session-and-commit-require-enrolled-class');
  gap('attendance-readback', 'no-catalogued-configured-session-roster-read');
  // The acceptance above was served and checked; the GAP lines stay outside it.
  output(`STEP14 verdict PASS scope=${STEP14_ACCEPTANCE} gaps=${gaps}`);
  return { status: 'PASS', exitCode: 0, gaps };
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
    const result = await firstSchoolSmoke({ ...parseSmokeArgs(process.argv.slice(2)), email, password });
    process.exitCode = result.exitCode;
  } catch (error) {
    // A stop inside the smoke already printed its verdict; anything else fails at inputs.
    if (error?.message !== 'SMOKE_STOP') console.log('STEP14 verdict FAIL at=inputs');
    console.error('STEP14 driver STOP');
    process.exitCode = 1;
  }
}
