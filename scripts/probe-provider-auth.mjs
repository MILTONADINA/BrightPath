#!/usr/bin/env node
// SEC-058: bounded outside-in deployment probe. Never prints keys, bodies or addresses.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function parseProviderSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid provider settings');
  for (const [name, expected] of Object.entries({
    disable_signup: true,
    mailer_autoconfirm: false,
    anonymous_users: false,
  })) {
    if (value[name] !== expected) throw new Error(`Unsafe provider setting: ${name}`);
  }
  if (
    !value.external ||
    value.external.email !== true ||
    Object.entries(value.external).some(([name, enabled]) => name !== 'email' && enabled !== false)
  )
    throw new Error('Unexpected provider sign-in method');
  return { signupDisabled: true, autoconfirm: false, anonymousUsers: false };
}

export function parsePasswordRefusal(status, value) {
  if (status === 429 && value?.code === 'over_request_rate_limit') return 'throttled';
  if (status === 400 && value?.code === 'invalid_credentials') return 'refused';
  throw new Error('Unexpected password-grant response (no response detail retained)');
}

async function boundedJson(response) {
  if (!response.body) throw new Error('Empty provider response');
  const reader = response.body.getReader();
  let text = '';
  let bytes = 0;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 65536) throw new Error('Provider response exceeds 64 KiB');
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function probeProviderAuth({
  origin,
  publishableKey,
  attempts = 32,
  transport = fetch,
  pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  allowLoopback = false,
}) {
  const url = new URL(origin);
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    (url.protocol !== 'https:' &&
      !(allowLoopback && url.hostname === '127.0.0.1' && url.protocol === 'http:')) ||
    !Number.isSafeInteger(attempts) ||
    attempts < 31 ||
    attempts > 36 ||
    typeof publishableKey !== 'string' ||
    !/^[\x21-\x7e]{1,16384}$/.test(publishableKey)
  )
    throw new Error('Invalid bounded probe configuration');
  const email = `pe-probe-${randomUUID()}@example.invalid`;
  async function request(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await transport(`${origin}/auth/v1/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
      });
      const value = await boundedJson(response);
      if (controller.signal.aborted) throw new Error('Provider probe timed out');
      return { status: response.status, value };
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }
  const settings = await request('settings');
  if (settings.status !== 200) throw new Error('Provider settings unavailable');
  parseProviderSettings(settings.value);
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    // <=4 requests/s, including the settings request. Stop on the first 429.
    await pause(250);
    const result = await request('token?grant_type=password', {
      email,
      password: `wrong-${randomUUID()}`,
    });
    if (parsePasswordRefusal(result.status, result.value) === 'throttled')
      return { settings: 'safe', throttleAt: attempt, attempted: attempt };
  }
  throw new Error(`Provider did not throttle within ${attempts} wrong-password attempts`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [origin, confirm] = process.argv.slice(2);
    if (!origin || confirm !== `--confirm-origin=${origin}`)
      throw new Error(
        'Usage: probe-provider-auth.mjs ORIGIN --confirm-origin=ORIGIN (publishable key on stdin)'
      );
    const publishableKey = readFileSync(0).toString('utf8').trim();
    const result = await probeProviderAuth({ origin, publishableKey });
    console.log(`PASS provider settings; wrong-password throttle at attempt ${result.throttleAt}`);
  } catch {
    console.error(
      'FAIL provider-auth probe: verify settings, rate limits and connectivity; no provider detail retained'
    );
    process.exitCode = 1;
  }
}
