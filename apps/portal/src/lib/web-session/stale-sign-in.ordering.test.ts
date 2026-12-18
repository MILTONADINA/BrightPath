/**
 * ADR-005 stale sign-in revocation: the handle probe runs only after the sign-out that ended the session has settled
 * (successfully or not). Probing earlier reads the cookie the sign-out is still clearing, so the revocation would race
 * the logout it follows.
 */
import { describe, expect, it, vi } from "vitest";
import { revokeStaleSignIn } from "./stale-sign-in";
import { statusBodyOf } from "./bff-preprincipal-wire.fixture";
import type { BffHttpResult } from "./bff-session-http";

const CSRF = "A".repeat(21) + "_" + "b".repeat(20) + "-";
const PRINCIPAL = {
  userId: "00000000-0000-4000-8000-000000000001",
  tenantId: "00000000-0000-4000-8000-000000000002",
  role: "teacher",
  mustChangePassword: false,
};
const signedIn = (): BffHttpResult => ({ status: 200, body: statusBodyOf(PRINCIPAL, CSRF) });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("revokeStaleSignIn waits for the sign-out in flight", () => {
  it("probes the held handle only after the pending sign-out settles, then revokes it", async () => {
    let endSignOut!: () => void;
    const ending = new Promise<void>((resolve) => {
      endSignOut = resolve;
    });
    const status = vi.fn(async () => signedIn());
    const logout = vi.fn(async () => undefined);

    const run = revokeStaleSignIn({ result: signedIn(), ended: true, ending, status, logout });
    await flush();
    expect(status).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();

    endSignOut();
    await run;
    expect(status).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it("a failed sign-out still lets the stale session be probed and revoked", async () => {
    const status = vi.fn(async () => signedIn());
    const logout = vi.fn(async () => undefined);
    await revokeStaleSignIn({
      result: signedIn(),
      ended: true,
      ending: Promise.reject(new Error("logout transport failed")),
      status,
      logout,
    });
    expect(status).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
  });
});
