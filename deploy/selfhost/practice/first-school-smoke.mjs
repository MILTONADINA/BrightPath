import { createHmac, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { lookup as dnsLookup } from 'node:dns/promises';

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

export { STEP14_LINE, STEP14_ACCEPTANCE, step14Evidence } from './step14-evidence.mjs';
import { STEP14_ACCEPTANCE } from './step14-evidence.mjs';
import { STEP14_GAPS, gapLine } from './step14-gaps.mjs';
export { STEP14_GAPS, STEP14_PROFILE } from './step14-gaps.mjs';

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

/** Empty-school acceptance smoke, not a seed. Its verdict is PASS (exit 0) only when
 * the invited administrator signs in, reaches AAL2 in the provisioned tenant, reads
 * the provisioned leaf school and performs one school write (level structure create)
 * confirmed by an independent catalogued readback (GET level-structures/in-force),
 * and every GAP names a row the profile excludes. Any refusal, and any GAP on a row
 * the profile enables, is FAIL (exit 1). An acceptance write that could not be
 * attempted (BLOCKED) is NOT_REACHED (exit 2). See step14-gaps.mjs.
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
  lookup = dnsLookup,
  gapCatalogue = STEP14_GAPS,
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
  const gaps = [];
  let blocked = null,
    confirmed = false;
  const gap = (name) => {
    line(name, gapLine(name, gapCatalogue));
    gaps.push(gapCatalogue[name]);
  };
  const block = (name, reason) => {
    blocked ??= name;
    line(name, `BLOCKED ${reason}`);
  };
  const stop = (name, status) => {
    line(name, status);
    output(`STEP14 verdict FAIL at=${name}`);
    throw new Error('SMOKE_STOP');
  };
  function ensure(condition) {
    if (!condition) throw new Error('RESPONSE_MISMATCH');
  }
  // The practice origin is https://bp-job.localhost:<port>. The driver's own client dials 127.0.0.1,
  // but this child uses the operator host's resolver: a *.localhost name must resolve, and only to
  // loopback, before any credential is sent (verdict finding 4).
  if (origin.hostname.endsWith('.localhost')) {
    let addresses = [];
    try {
      addresses = await lookup(origin.hostname, { all: true });
    } catch {
      addresses = [];
    }
    const loopback = (a) => /^127\./.test(a?.address ?? '') || a?.address === '::1';
    if (!addresses.length || !addresses.every(loopback))
      stop('origin-resolve', 'REFUSED status=0 code=LOCALHOST_NOT_LOOPBACK');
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

  gap('academic-year');
  gap('calendar');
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
  // The acceptance write: never overwrite a school's structure; a variant is an owner admission.
  if (current.version) {
    block('level', 'existing-structure-not-overwritten');
  } else if (!schemaVariantId) {
    block('level', 'requires-admitted-schema-variant');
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
    confirmed = true;
  }
  gap('class');
  gap('learner');
  gap('enrolment');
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
  gap('attendance-mark');
  gap('attendance-readback');
  const verdict = step14Verdict({ gaps, confirmed, blocked });
  output(verdict.line);
  return verdict.result;
}

/** CTO ruling 2026-12-18. FAIL (exit 1) when any GAP is on a row the profile enables;
 * else PASS (exit 0) only when the school write was confirmed by its independent
 * readback; else NOT_REACHED (exit 2) at the blocked acceptance step. */
export function step14Verdict({ gaps, confirmed, blocked }) {
  const enabledGaps = gaps.filter((g) => g.status !== 'excluded');
  const counts = { gaps: gaps.length, enabledGaps: enabledGaps.length };
  if (enabledGaps.length)
    return {
      line: `STEP14 verdict FAIL at=${enabledGaps[0].name} enabled-gaps=${enabledGaps.length}`,
      result: { status: 'FAIL', exitCode: 1, ...counts },
    };
  if (!confirmed)
    return {
      line: `STEP14 verdict NOT_REACHED at=${blocked ?? 'level'}`,
      result: { status: 'NOT_REACHED', exitCode: 2, ...counts },
    };
  return {
    line: `STEP14 verdict PASS scope=${STEP14_ACCEPTANCE} gaps=${gaps.length}`,
    result: { status: 'PASS', exitCode: 0, ...counts },
  };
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
