import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

type Result = { name: string; ok: boolean; error?: string };
const names = [
  'online logout cutoff and request-token provider revoke',
  'refresh minted after cutoff and effect-time intent replay denied',
  'hash-only capability issuance and rotation',
  'unknown forged mismatched session principal tenant and provider rejected',
  'valid replay acknowledges without effects on any session',
  'provider failure remains indeterminate while cutoff commits',
  'cookie plus Bearer and capability under principal B rejected',
  'validated DTO rejects bare session id and extra authority fields',
  'RLS blocks direct client capability access',
  'public HTTP revocation validates channel DTO acknowledgement and throttle',
  'NOT_PROVEN (deferred provider revocation mechanism undecided: ADR-012 7.1)',
];

describe('F10 INV-SEC-022 native backend revocation (not custody acceptance)', () => {
  let results: Result[];
  beforeAll(() => {
    results = JSON.parse(
      execFileSync(
        process.execPath,
        [join(__dirname, 'native-session.pglite-runner.cjs')],
        {
          cwd: join(__dirname, '../..'),
          timeout: 60000,
          encoding: 'utf8',
          env: {
            ...process.env,
            TS_NODE_PROJECT: join(__dirname, '../../tsconfig.json'),
          },
        },
      ),
    );
  }, 65000);
  it.each(names)('F10 INV-SEC-022 %s', (name) => {
    const result = results.find((row) => row.name === name);
    expect(result).toBeDefined();
    expect(result?.error).toBeUndefined();
    expect(result?.ok).toBe(true);
  });
});
