// INV-VERIFY-024-CLASS: Enumerates every production source and asserts no import or write crosses the school-fee and platform-payment boundary.
import { readFileSync, readdirSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { boundaryCrossings } from './platform-payment-census.spec-helper';

describe('P8-72 school fee collection and platform payments import census', () => {
  const root = join(__dirname, '..');
  const sources = new Map(
    (readdirSync(root, { recursive: true }) as string[])
      .filter(
        (file) =>
          file.endsWith('.ts') &&
          !/\.(spec|test|spec-helper|d)\.ts$/.test(file),
      )
      .map((file) => [
        relative(root, join(root, file)).split('\\').join(posix.sep),
        readFileSync(join(root, file), 'utf8'),
      ]),
  );

  /**
   * The platform side is `platform-payments/`. While that folder holds no
   * production file, the pass on the real tree is by absence and the planted
   * cases below are what prove the census can refuse.
   */
  it('P8-72 neither side imports the other side writers', () => {
    const census = boundaryCrossings(sources);
    expect(census.feeWriters).toEqual(
      expect.arrayContaining([
        'finance/mobile-money-settlement.queries.ts',
        'finance/manual-payment-create.helper.ts',
        'financial/financial-mpesa-initiation.helper.ts',
      ]),
    );
    expect(census.crossings).toEqual([]);
  });

  it.each([
    [
      'a platform file importing a fee writer',
      'platform-payments/planted.ts',
      "import { x } from '../finance/manual-payment-create.helper';",
    ],
    [
      'a platform file reaching a fee writer through another file',
      'platform-payments/planted.ts',
      "import { x } from '../finance/subscription-planted';",
    ],
    [
      'a fee writer importing the platform path',
      'finance/planted-fee-writer.ts',
      "import { x } from '../platform-payments/platform-payment-helper';\nprisma.payments.create({});",
    ],
    ...(
      [
        [
          'a dynamic import',
          "export const x = () => import('../finance/manual-payment-create.helper');",
        ],
        [
          'a require',
          "const x = require('../finance/manual-payment-create.helper');",
        ],
        [
          'an import-equals require',
          "import x = require('../finance/manual-payment-create.helper');",
        ],
        [
          'a src/ path',
          "import { x } from 'src/finance/manual-payment-create.helper';",
        ],
        [
          'a bracketed delegate',
          "export const x = (tx) => tx['payments'].create({});",
        ],
        [
          'createManyAndReturn',
          'export const x = (tx) => tx.payments.createManyAndReturn({});',
        ],
        [
          'lower-case SQL',
          "export const x = 'insert into payments (id) values ($1)';",
        ],
        [
          'quoted SQL',
          'export const x = \'UPDATE "public"."payments" SET status = 1\';',
        ],
        [
          'the fee structures table',
          'export const x = (tx) => tx.fee_structures.update({});',
        ],
        [
          'the M-Pesa fee table',
          "export const x = 'DELETE FROM public.mpesa_transactions';",
        ],
      ] as const
    ).map(([name, source]) => [
      `a platform file with ${name}`,
      'platform-payments/planted.ts',
      source,
    ]),
    [
      'a fee writer loading the platform path lazily',
      'finance/planted-fee-writer.ts',
      "export const x = (tx) => tx.payments.create({}) && import('../platform-payments/platform-payment-helper');",
    ],
  ])('P8-72 the census refuses %s', (_, file, source) => {
    const planted = new Map(sources)
      .set(
        'platform-payments/platform-payment-helper.ts',
        'export const x = 1;',
      )
      .set(
        'finance/subscription-planted.ts',
        "export * from './manual-payment-create.helper';",
      )
      .set(file, source);
    expect(boundaryCrossings(planted).crossings).not.toEqual([]);
  });
});
