import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { ReceiptSecretRefusedError } from './evidence-receipt-filter.helper';
import {
  parseRunbookArgs,
  runRunbookCli,
  runbookMain,
} from './legacy-credential-runbook.cli';

describe('parseRunbookArgs coverage gaps', () => {
  const OP = '11111111-1111-4111-8111-111111111111';
  it('rejects a flag that has no value', () => {
    expect(parseRunbookArgs(['inventory', '--operator'])).toBeNull();
  });
  it('requires an input file for custody-verdict', () => {
    expect(parseRunbookArgs(['custody-verdict', '--operator', OP])).toBeNull();
    expect(
      parseRunbookArgs([
        'custody-verdict',
        '--operator',
        OP,
        '--input',
        'r.json',
      ]),
    ).toMatchObject({
      command: 'custody-verdict',
      input: 'r.json',
    });
  });

  it('names a secret refusal, a domain error, bad JSON and an unknown throw', async () => {
    const OP = '11111111-1111-4111-8111-111111111111';
    const cases: Array<{ error: unknown; text: string; file?: string }> = [
      {
        error: new ReceiptSecretRefusedError([
          { path: 'receipt.field', kind: 'canary' } as never,
        ]),
        text: 'CUSTODY.RECEIPT.REFUSED at receipt.field',
      },
      {
        error: new DomainException(ErrorCode.VALIDATION_FAILED, 'nope'),
        text: `${ErrorCode.VALIDATION_FAILED}: nope`,
      },
      {
        error: new SyntaxError('bad'),
        text: 'CUSTODY.INPUT.INVALID',
        file: '{',
      },
      { error: 12, text: 'refused: Error' },
    ];
    expect(Array.from(cases).length).toBeGreaterThan(0);
    for (const item of cases) {
      const err: string[] = [];
      const code = await runRunbookCli(['inventory', '--operator', OP], {
        createContext: async () => ({
          get: () => ({
            run: async () => {
              throw item.error;
            },
          }),
          close: async () => undefined,
        }),
        out: () => undefined,
        err: (line) => err.push(line),
        readFile: () => item.file ?? '{}',
      });
      expect(code).toBe(1);
      expect(err.join('\n')).toContain(item.text);
    }
  });

  it('warns when the application context fails to close', async () => {
    const err: string[] = [];
    const code = await runRunbookCli(['inventory', '--operator', OP], {
      createContext: async () => ({
        get: () => ({
          run: async () => ({
            receiptId: 'r1',
            digest: 'd1',
            receipt: { ok: true },
          }),
        }),
        close: async () => {
          throw new Error('close');
        },
      }),
      out: () => undefined,
      err: (line) => err.push(line),
    });
    expect(code).toBe(0);
    expect(err.join('\n')).toContain('context close failed');
  });

  it('exits 1 when the runbook bootstrap throws', async () => {
    const err: string[] = [];
    const exits: number[] = [];
    await runbookMain(['inventory', '--operator', OP], {
      createContext: async () => {
        throw new Error('boot');
      },
      out: () => undefined,
      err: (line) => err.push(line),
      exit: (code) => exits.push(code),
    });
    expect(exits).toEqual([1]);
    expect(err.join('\n')).toContain('bootstrap failed');
  });
});
