/**
 * Global test doubles must remain transport doubles, not shadow products.
 *
 * INV-VERIFY-023. These are mutation-sensitive behavioural checks for the four
 * false-green fixtures removed in R122. They intentionally exercise the
 * globally installed Supabase/fetch doubles without replacing them locally:
 * an undeclared edge function fails closed, a nonexistent RPC stays missing,
 * jsdom refuses to impersonate a webhook endpoint, and the auth double does
 * not derive identity-provider decisions or tenant/role claims from credentials.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/lib/auth/supabase-client';
import { supabaseRpcDouble } from './supabase-rpc-double';

describe('global fixture contract (INV-VERIFY-023)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not fabricate bulk-import validation or execution success', async () => {
    for (const functionName of ['bulk-import-validate', 'bulk-import-execute']) {
      const result = await supabase.functions.invoke(functionName, {
        body: {
          entityType: 'students',
          rows: [{ full_name: '', admission_number: '' }],
        },
      });
      expect(result.data).toBeNull();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.error?.message).toContain(functionName);
    }
  });

  it('does not grant an import lock backed only by the test process', async () => {
    // The RPC is absent from the generated Database type, so it is called on
    // the installed double's implementation rather than the typed client.
    expect(vi.mocked(supabase.rpc).getMockImplementation()).toBe(supabaseRpcDouble);
    const result = await supabaseRpcDouble('acquire_import_lock', {
      p_tenant_id: 'tenant-a',
      p_entity_type: 'students',
      p_user_id: 'user-a',
    });
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe('PGRST202');
  });

  it('refuses to impersonate the Stripe webhook over global fetch', async () => {
    await expect(
      fetch('https://example.supabase.co/functions/v1/stripe-webhook', {
        method: 'POST',
        headers: { 'stripe-signature': 'any-forged-value' },
        body: JSON.stringify({ id: 'evt_forged' }),
      }),
    ).rejects.toThrow(/Refusing to fake a Supabase edge function response/);
  });

  it('does not derive auth policy, role, or tenant claims from credentials', async () => {
    const result = await supabase.auth.signInWithPassword({
      email: 'admin@a1.test',
      password: 'wrong-password',
    });

    // A dumb transport double hands back its canned identity. The deleted
    // fixture instead rejected this password, minted role=admin from the email
    // substring and tenant-a1 from the domain — all product decisions.
    expect(result.error).toBeNull();
    expect(result.data.user?.email).toBe('admin@a1.test');
    expect(result.data.user?.user_metadata?.role).toBeUndefined();
    expect(result.data.user?.user_metadata?.tenant_id).toBeUndefined();
    expect(result.data.user?.user_metadata?.tenant_id).not.toBe('tenant-a1');
  });
});
