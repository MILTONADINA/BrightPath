import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';
import { isBlockedAddress } from '../common/ssrf-guard';

/**
 * CTO ruling (SEC-07): the SMTP connection test may only dial the standard mail
 * submission ports. An arbitrary tenant-supplied port turns the test into a
 * port scanner / internal-service prober against any public host.
 */
export const ALLOWED_SMTP_PORTS: readonly number[] = [25, 465, 587, 2525];

/** The port as a number when it is exactly one allowed decimal port, else null. */
export function parseAllowedSmtpPort(raw: string | number): number | null {
  const text = String(raw).trim();
  if (!/^\d{1,5}$/.test(text)) return null;
  const port = Number(text);
  return ALLOWED_SMTP_PORTS.includes(port) ? port : null;
}

/** INV-SEC-081: resolve once, vet EVERY answer, return only a vetted IP literal. */
export async function resolveSafeSmtpAddress(host: string): Promise<string> {
  if (isIP(host)) {
    if (isBlockedAddress(host)) {
      throw new Error(`blocked IP literal: ${host}`);
    }
    return host;
  }
  let addresses: { address: string }[];
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('SMTP host did not resolve');
  }
  if (addresses.length === 0) throw new Error('SMTP host did not resolve');
  for (const { address } of addresses) {
    if (isBlockedAddress(address)) {
      throw new Error(`host ${host} resolves to blocked address ${address}`);
    }
  }
  return addresses[0].address; // Never hand a hostname back to the transport.
}
