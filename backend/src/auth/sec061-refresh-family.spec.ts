import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

it('SEC-061 replays the receipt migration and refuses consumed provider tokens with exact-family revocation', () => {
  const output = execFileSync(
    process.execPath,
    [resolve(__dirname, 'sec061-refresh-family.pglite-runner.cjs')],
    {
      cwd: resolve(__dirname, '../../..'),
      env: {
        ...process.env,
        TS_NODE_PROJECT: resolve(__dirname, '../../tsconfig.json'),
      },
      encoding: 'utf8',
      timeout: 60000,
    },
  );
  expect(output).toContain(
    'SEC-061 normal_single_refresh=accepted provider_exchanges=1',
  );
  expect(output).toContain(
    'SEC-061 consumed_replay=401 bff_family=REVOKED provider_family=gone sibling=LIVE audit=REVOKED plaintext_receipts=0',
  );
  expect(output).toContain(
    'SEC-061 migration_replay=PASS existing_row_receipts=PASS RLS=enabled client_receipt_access=denied RPC=service_role_only cleanup=cascade',
  );
}, 65000);
