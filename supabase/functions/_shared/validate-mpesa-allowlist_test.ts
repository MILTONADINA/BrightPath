import { decideSourceIp } from "./source-ip-allowlist.ts";
import {
  runValidator,
  validateProposed,
} from "./validate-mpesa-allowlist.ts";

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

const noStdin = () => Promise.reject(new Error("stdin must not be read"));

Deno.test("validator accepts a valid union and prints the parsed ranges", () => {
  const result = validateProposed("196.201.214.200, 196.201.212.0/24");
  assert(result.code === 0, "valid union must exit 0");
  assert(result.lines[0] === "ACCEPT", "first line must be ACCEPT");
  assert(
    result.lines.includes("  196.201.214.200/32 (1 addresses)"),
    `host range missing: ${result.lines.join("|")}`,
  );
  assert(
    result.lines.includes("  196.201.212.0/24 (256 addresses)"),
    `/24 range missing: ${result.lines.join("|")}`,
  );
});

Deno.test("validator rejects with the exact reason, exit 1", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["not-an-ip", "REJECT: invalid CIDR entry: not-an-ip"],
    ["196.201.214.200, bogus", "REJECT: invalid CIDR entry: bogus"],
    ["196.201.214.200/24", "REJECT: invalid CIDR entry: 196.201.214.200/24"],
    ["", "REJECT: allowlist is empty"],
    ["2001:db8::/32", "REJECT: invalid CIDR entry: 2001:db8::/32"],
    ["::1", "REJECT: invalid CIDR entry: ::1"],
    ["0.0.0.0/0", "REJECT: allow-all prefix refused: 0.0.0.0/0"],
  ];
  for (const [value, line] of cases) {
    const result = validateProposed(value);
    assert(result.code === 1, `${value} must exit 1`);
    assert(result.lines.length === 1, `${value} must print one line`);
    assert(result.lines[0] === line, `${value}: got ${result.lines[0]}`);
  }
});

Deno.test("validator rejects private, non-public and too-broad ranges", () => {
  for (const value of ["10.0.0.0/24", "192.168.1.1", "127.0.0.1", "100.64.0.0/16"]) {
    const result = validateProposed(value);
    assert(result.code === 1, `${value} (non-public) must exit 1`);
    assert(result.lines[0].startsWith("REJECT: "), `${value} must REJECT`);
  }
  const broad = validateProposed("196.0.0.0/8");
  assert(broad.code === 1, "/8 prefix must exit 1");
  assert(broad.lines[0].startsWith("REJECT: "), "/8 must REJECT");
});

Deno.test("validator rejects a union over the size cap (oversize)", () => {
  const oversize = validateProposed("196.1.0.0/16 196.2.0.0/16 196.3.0.0/16");
  assert(oversize.code === 1, "oversize union must exit 1");
  assert(
    oversize.lines[0] === "REJECT: ranges together exceed 131072 addresses",
    `got ${oversize.lines[0]}`,
  );
});

Deno.test("validator checks the optional trusted-hop count", () => {
  assert(validateProposed("196.201.214.200", "2").code === 0, "hops 2 ok");
  const bad = validateProposed("196.201.214.200", "9");
  assert(bad.code === 1, "hops 9 must exit 1");
  assert(bad.lines[0] === "REJECT: invalid trusted hop count", bad.lines[0]);
});

Deno.test("validator verdict equals the webhook's decision for the same value", () => {
  // Same parser: whatever the validator rejects, the webhook answers
  // `misconfigured` for; whatever it accepts, the webhook can allow.
  const headers = new Headers({ "x-forwarded-for": "196.201.214.200" });
  for (const value of ["196.201.214.200", "bogus", "10.0.0.0/24", "::1", ""]) {
    const accepted = validateProposed(value).code === 0;
    const kind = decideSourceIp(headers, value).kind;
    assert(
      accepted === (kind !== "misconfigured"),
      `${value}: validator accepted=${accepted}, webhook=${kind}`,
    );
  }
});

Deno.test("CLI core: argument, stdin and usage handling", async () => {
  const fromArg = await runValidator(["196.201.214.200"], noStdin);
  assert(fromArg.code === 0, "argument value accepted");
  const fromStdin = await runValidator(["-"], () =>
    Promise.resolve("196.201.214.200\n"));
  assert(fromStdin.code === 0, "stdin value accepted");
  const stdinBad = await runValidator(["-"], () => Promise.resolve("bogus\n"));
  assert(stdinBad.code === 1, "stdin bad value rejected");
  const none = await runValidator([], noStdin);
  assert(none.code === 2, "no argument is a usage error");
  const many = await runValidator(["a", "1", "x"], noStdin);
  assert(many.code === 2, "three arguments is a usage error");
});
