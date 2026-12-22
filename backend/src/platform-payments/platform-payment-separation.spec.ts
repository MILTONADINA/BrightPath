import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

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
