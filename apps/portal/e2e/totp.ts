import { createHmac } from 'node:crypto';

/**
 * RFC 6238 TOTP (SHA-1, 6 digits, 30 s): the authenticator-app default the
 * provider issues, computed the same way as
 * deploy/selfhost/staging-proofs/bff-invitation.test.mjs. The secret comes
 * only from the gitignored local accounts file; neither it nor a code is ever
 * logged or attached to a report.
 *
 * The provider accepts a code once per step (replay protection), so every
 * code handed out waits for a step after the last one this worker spent for
 * the same secret. Journeys that share a principal live in ONE serial spec
 * file, so two workers never race for the same step.
 */
const STEP_MS = 30_000;
const lastStepBySecret = new Map<string, number>();

function base32(text: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/[\s=]+/g, '').toUpperCase()) {
    const value = alphabet.indexOf(ch);
    if (value < 0) throw new Error('The TOTP secret in the local accounts file is not base32.');
    bits += value.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', base32(secret)).update(counter).digest();
  const at = mac[mac.length - 1] & 0x0f;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const currentStep = () => Math.floor(Date.now() / STEP_MS);

/**
 * The step a code must be taken from: the current one, unless it may already be spent for this identity.
 * `lastStep` is the step the last code for this secret came from in THIS worker process. With no memory
 * (`undefined`) the live window may already be spent: Playwright restarts its worker after any failed test,
 * which drops this module's memory while the server still remembers the code an earlier journey used, and a
 * replayed code is refused (list A run 080130: one failure made the next admin sign-in replay a window, then
 * hit the per-identifier login budget). So a process's first code for a secret waits for the next window
 * (at most one 30 s step); afterwards an unspent current step is used at once.
 */
export function nextUnspentStep(now: number, lastStep: number | undefined): number {
  const current = Math.floor(now / STEP_MS);
  if (lastStep === undefined) return current + 1;
  return current > lastStep ? current : lastStep + 1;
}

/** A fresh, never-spent code for this secret (waits up to one step for the next window). */
export async function freshTotp(secret: string): Promise<string> {
  const step = nextUnspentStep(Date.now(), lastStepBySecret.get(secret));
  while (Date.now() < step * STEP_MS) await new Promise((resolve) => setTimeout(resolve, 500));
  lastStepBySecret.set(secret, step);
  return totpAt(secret, step);
}

/** A well-formed code that is not valid for this secret in the current window (refusal journeys). */
export function wrongTotp(secret: string): string {
  const step = currentStep();
  const valid = new Set([step - 1, step, step + 1].map((s) => totpAt(secret, s)));
  for (let n = 0; n < 1_000_000; n += 1) {
    const candidate = String((Number(totpAt(secret, step)) + 500_000 + n) % 1_000_000).padStart(6, '0');
    if (!valid.has(candidate)) return candidate;
  }
  throw new Error('Could not derive a wrong TOTP code.');
}
