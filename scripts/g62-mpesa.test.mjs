// INV-SEC-036 / INV-VERIFY-001: both gate invocations use the locked offline wrapper.
import test from 'node:test';
import { fixture, put, source, run, proof } from './g62-fixture.mjs';
for (const label of ['mpesa-accept-invocation', 'mpesa-reject-invocation']) {
  test(label + ' clean/reject/restore', (t) => {
    const root = fixture(t, ['scripts/validate-mpesa-allowlist.sh', '.deno-version', 'deno.lock',
      'supabase/functions/_shared/validate-mpesa-allowlist.ts', 'supabase/functions/_shared/source-ip-allowlist.ts']);
    put(root, 'value.txt', '196.201.214.200');
    proof(t, label, () => run(root, 'bash', ['scripts/validate-mpesa-allowlist.sh', source(root, 'value.txt')]),
      () => put(root, 'value.txt', '10.0.0.0/8'), () => put(root, 'value.txt', '196.201.214.200'), /REJECT:/);
  });
}
