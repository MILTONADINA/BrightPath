// INV-VERIFY-024-CLASS: Enumerates every production source and asserts no import or write crosses the school-fee and platform-payment boundary.
import { readFileSync, readdirSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import ts from 'typescript';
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

  it('P8-72 INV-MONEY-271 neither side imports the other side writers', () => {
    const census = boundaryCrossings(sources);
    expect(census.feeWriters).toEqual(
      expect.arrayContaining([
        'finance/mobile-money-settlement.queries.ts',
        'finance/manual-payment-create.helper.ts',
        'financial/financial-mpesa-initiation.helper.ts',
      ]),
    );
    expect(census.platformFiles.length).toBeGreaterThanOrEqual(10);
    expect(census.crossings).toEqual([]);
  });

  it('AC6 keeps the settlement binding outside the platform folder and out of the fee writers', () => {
    const census = boundaryCrossings(sources);
    const bound = [...sources.keys()].filter((file) =>
      file.startsWith('platform-payment-settlement/'),
    );
    expect(bound.length).toBeGreaterThanOrEqual(3);
    for (const file of bound) expect(census.feeWriters).not.toContain(file);
    expect(census.platformFiles).not.toEqual(expect.arrayContaining(bound));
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
      'a platform file importing the settlement binding',
      'platform-payments/planted.ts',
      "import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';\nexport const x = PlatformPaymentSettlementBinding;",
    ],
    [
      'a fee writer loading the platform path lazily',
      'finance/planted-fee-writer.ts',
      "export const x = (tx) => tx.payments.create({}) && import('../platform-payments/platform-payment-helper');",
    ],
  ])('P8-72 INV-MONEY-271 the census refuses %s', (_, file, source) => {
    const planted = new Map(sources)
      .set(
        'finance/subscription-planted.ts',
        "export * from './manual-payment-create.helper';",
      )
      .set(file, source);
    expect(boundaryCrossings(planted).crossings).not.toEqual([]);
  });
});

/** Source boundary only. This does not certify the legacy services' storage. */
describe('platform adapter versus school-fee domain boundary', () => {
  it('lists no shared exported domain symbols, fee imports, tables or ambient credentials in the new adapter boundary', () => {
    const production = readdirSync(__dirname).filter(
      (file) =>
        file.endsWith('.ts') &&
        !file.endsWith('.spec.ts') &&
        !file.endsWith('.spec-helper.ts'),
    );
    expect(production.length).toBeGreaterThanOrEqual(6);
    const feeFiles = [
      '../finance/finance-gateway-stripe.service.ts',
      '../finance/finance-gateway-payments.service.ts',
      '../financial/financial-mpesa.service.ts',
    ];
    const names = (source: string) =>
      Array.from(
        source.matchAll(
          /export\s+(?:declare\s+)?(?:class|interface|type|function|const|enum)\s+(\w+)/g,
        ),
        (match) => match[1],
      );
    const platformSymbols = new Set<string>();
    const feeSymbols = new Set(
      feeFiles.flatMap((file) =>
        names(readFileSync(join(__dirname, file), 'utf8')),
      ),
    );
    for (const file of production) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      names(source).forEach((name) => platformSymbols.add(name));
      expect(source).not.toMatch(
        /process\.env|ConfigService|payment_gateway_configs|public\.payments\b|public\.invoices\b/,
      );
      const ast = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of ast.statements) {
        if (
          !ts.isImportDeclaration(node) ||
          !ts.isStringLiteral(node.moduleSpecifier)
        )
          continue;
        const path = node.moduleSpecifier.text;
        expect(path).not.toMatch(/finance-collection|financial\/|gateway|fee-/);
        if (path.startsWith('../finance/'))
          expect(path).toMatch(/^\.\.\/finance\/subscription-/);
      }
    }
    const shared = [...platformSymbols]
      .filter((name) => feeSymbols.has(name))
      .sort();
    console.log(
      `platform/fee shared exported domain symbols: ${JSON.stringify(shared)}`,
    );
    expect(shared).toEqual([]);
  });
});
