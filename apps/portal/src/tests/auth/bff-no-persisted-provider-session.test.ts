/**
 * ADR-005 / M2: under the BFF cookie session the browser must not persist or
 * auto-refresh a Supabase provider session. Mutation proof: flipping either
 * flag in supabase-client.ts makes this suite fail.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

interface ClientOptions {
  auth: { persistSession?: boolean; autoRefreshToken?: boolean; storage?: unknown };
}
const { createClient } = vi.hoisted(() => ({
  createClient: vi.fn((_url: string, _key: string, _options: ClientOptions) => ({ auth: {} })),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
// setup-tests.ts replaces this module globally; this suite needs the real one.
vi.unmock("@/lib/auth/supabase-client");

describe("portal Supabase client under the BFF session", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    createClient.mockClear();
  });

  it("never persists or refreshes a provider session when the BFF is on", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "true");
    await import("@/lib/auth/supabase-client");
    const options = createClient.mock.calls[0]?.[2];
    if (!options) throw new Error("createClient was not called");
    expect(options.auth.persistSession).toBe(false);
    expect(options.auth.autoRefreshToken).toBe(false);
    expect(options.auth.storage).toBeUndefined();
  });

  it("keeps the legacy persisted session only when the switch is literally 'false'", async () => {
    vi.stubEnv("VITE_BFF_WEB_SESSION", "false");
    await import("@/lib/auth/supabase-client");
    const options = createClient.mock.calls[0]?.[2];
    if (!options) throw new Error("createClient was not called");
    expect(options.auth.persistSession).toBe(true);
  });
});
