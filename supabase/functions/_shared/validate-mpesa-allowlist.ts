/**
 * Offline validator for a PROPOSED MPESA_CALLBACK_ALLOWED_CIDRS value
 * (INV-SEC-036, runbook docs/ops/RUNBOOKS/MPESA_ALLOWLIST_ROTATION.md).
 *
 * It owns no parsing or guard logic: it calls the same `parseAllowlistConfig`
 * and `validateStartupConfig` the webhook uses, so an ACCEPT here is exactly an
 * accepted value there. It needs no permission: no env, no network, no file
 * access (the value arrives as an argument or on stdin).
 *
 *   scripts/validate-mpesa-allowlist.sh '<value>' [<trusted-hops>]
 *   printf '%s' '<value>' | scripts/validate-mpesa-allowlist.sh -
 *
 * Prints `ACCEPT` plus the parsed ranges, or `REJECT: <reason>`. Exit 0/1;
 * exit 2 for wrong usage.
 */
import {
  type Ipv4Cidr,
  parseAllowlistConfig,
  validateStartupConfig,
} from "./source-ip-allowlist.ts";

export interface ValidatorResult {
  readonly code: 0 | 1 | 2;
  readonly lines: readonly string[];
}

function octets(n: number): string {
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
}

function prefixOf(mask: number): number {
  let prefix = 0;
  for (let bit = 31; bit >= 0 && ((mask >>> bit) & 1) === 1; bit--) prefix++;
  return prefix;
}

function describe(cidr: Ipv4Cidr): string {
  const prefix = prefixOf(cidr.mask);
  return `${octets(cidr.base)}/${prefix} (${2 ** (32 - prefix)} addresses)`;
}

/** Validate a proposed value with the webhook's own parser and guards. */
export function validateProposed(
  value: string,
  hops?: string,
): ValidatorResult {
  const startup = validateStartupConfig(value, hops);
  if (!startup.ok) return { code: 1, lines: [`REJECT: ${startup.reason}`] };
  const config = parseAllowlistConfig(value);
  if (!config.ok) return { code: 1, lines: [`REJECT: ${config.reason}`] };
  return {
    code: 0,
    lines: ["ACCEPT", ...config.cidrs.map((cidr) => `  ${describe(cidr)}`)],
  };
}

/** CLI core: `-` reads the value from `stdin`. Pure so tests can drive it. */
export async function runValidator(
  args: readonly string[],
  readStdin: () => Promise<string>,
): Promise<ValidatorResult> {
  if (args.length < 1 || args.length > 2) {
    return {
      code: 2,
      lines: ["usage: validate-mpesa-allowlist <value | -> [trusted-hops]"],
    };
  }
  const value = args[0] === "-" ? await readStdin() : args[0];
  return validateProposed(value, args[1]);
}

if (import.meta.main) {
  const { code, lines } = await runValidator(
    Deno.args,
    () => new Response(Deno.stdin.readable).text(),
  );
  for (const line of lines) console.log(line);
  Deno.exit(code);
}
