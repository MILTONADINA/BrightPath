// INV-VERIFY-024-CLASS: Enumerates every production source and asserts no file, import or write crosses the school-fee and platform-payment boundary.
import { readFileSync, readdirSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import ts from 'typescript';
import {
  boundaryCrossings,
  isPlatformFile,
} from './platform-payment-census.spec-helper';

const root = join(__dirname, '..');
const sources = new Map(
  (readdirSync(root, { recursive: true }) as string[])
    .filter(
      (file) =>
        file.endsWith('.ts') && !/\.(spec|test|spec-helper|d)\.ts$/.test(file),
    )
    .map((file) => [
      relative(root, join(root, file)).split('\\').join(posix.sep),
      readFileSync(join(root, file), 'utf8'),
    ]),
);

describe('P8-72 school fee collection and platform payments import census', () => {
  it('P8-72 reads both sides of the boundary', () => {
    const census = boundaryCrossings(sources);
    expect(census.feeWriters).toEqual(
      expect.arrayContaining([
        'finance/mobile-money-settlement.queries.ts',
        'finance/manual-payment-create.helper.ts',
        'financial/financial-mpesa-initiation.helper.ts',
      ]),
    );
    expect(census.platformFiles).toEqual(
      expect.arrayContaining([
        'finance/subscription-collection-reservation.helper.ts',
        'finance/subscription-invoice-create.helper.ts',
        'finance/finance-platform-writes.service.ts',
        'organization/organization-plan-checkout.service.ts',
      ]),
    );
    expect(census.platformFiles.length).toBeGreaterThanOrEqual(30);
  });

  it('P8-72 neither side writes the other side tables or loads its files', () => {
    expect(boundaryCrossings(sources).crossings).toEqual([]);
  });

  const planted = 'finance/subscription-planted-file.ts';
  it.each([
    [
      'a platform file importing a fee writer',
      planted,
      "import { x } from './manual-payment-create.helper';",
    ],
    [
      'a platform file reaching a fee writer through another file',
      planted,
      "import { x } from './planted-reexport';",
    ],
    [
      'a fee writer importing the platform path',
      'finance/planted-fee-writer.ts',
      "import { x } from './subscription-invoice-create.helper';\nprisma.payments.create({});",
    ],
    ...(
      [
        [
          'a dynamic import',
          "export const x = () => import('./manual-payment-create.helper');",
        ],
        ['a require', "const x = require('./manual-payment-create.helper');"],
        [
          'an import-equals require',
          "import x = require('./manual-payment-create.helper');",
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
    ).map(
      ([name, source]) =>
        [`a platform file with ${name}`, planted, source] as const,
    ),
    [
      'a file writing both money tables',
      'elsewhere/planted.ts',
      'export const x = (tx) => [tx.payments.create({}), tx.subscription_payments.create({})];',
    ],
    [
      'a fee writer loading the platform path lazily',
      'finance/planted-fee-writer.ts',
      "export const x = (tx) => tx.payments.create({}) && import('./subscription-invoice-create.helper');",
    ],
  ])('P8-72 the census refuses %s', (_, file, source) => {
    const real = new Set(boundaryCrossings(sources).crossings);
    const withPlant = new Map(sources)
      .set(
        'finance/planted-reexport.ts',
        "export * from './manual-payment-create.helper';",
      )
      .set(file, source);
    // Only what the plant adds: a crossing dev already has proves nothing.
    const added = boundaryCrossings(withPlant).crossings.filter(
      (crossing) => !real.has(crossing),
    );
    expect(added.filter((crossing) => crossing.includes(file))).not.toEqual([]);
  });
});

/** Source boundary only. This does not certify the storage behind either side. */
describe('platform payment versus school-fee domain boundary', () => {
  const production = [...sources.keys()].filter((file) =>
    isPlatformFile(file, sources.get(file)!),
  );
  const feeFiles = [
    'finance/finance-gateway-stripe.service.ts',
    'finance/finance-gateway-payments.service.ts',
    'financial/financial-mpesa.service.ts',
  ];
  const names = (source: string) =>
    Array.from(
      source.matchAll(
        /export\s+(?:declare\s+)?(?:class|interface|type|function|const|enum)\s+(\w+)/g,
      ),
      (match) => match[1],
    );

  it('P8-72 shares no exported domain symbol with the fee gateways', () => {
    expect(production.length).toBeGreaterThanOrEqual(30);
    const feeSymbols = new Set(
      feeFiles.flatMap((file) => names(sources.get(file)!)),
    );
    expect(feeSymbols.size).toBeGreaterThan(0);
    const shared = production
      .flatMap((file) => names(sources.get(file)!))
      .filter((name) => feeSymbols.has(name));
    expect(shared).toEqual([]);
  });

  it('P8-72 names no fee table or fee gateway store on the platform side', () => {
    const offenders = production.filter((file) =>
      /payment_gateway_configs|public\.payments\b|public\.invoices\b/.test(
        sources.get(file)!,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('P8-72 imports no fee collection module on the platform side', () => {
    const offenders = production.flatMap((file) =>
      ts
        .createSourceFile(
          file,
          sources.get(file)!,
          ts.ScriptTarget.Latest,
          true,
        )
        .statements.flatMap((node) =>
          ts.isImportDeclaration(node) &&
          ts.isStringLiteral(node.moduleSpecifier) &&
          /finance-collection|financial\/|gateway|\/fee-/.test(
            node.moduleSpecifier.text,
          )
            ? [`${file} -> ${node.moduleSpecifier.text}`]
            : [],
        ),
    );
    expect(offenders).toEqual([]);
  });
});
