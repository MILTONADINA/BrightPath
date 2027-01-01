import { posix } from 'node:path';
import ts from 'typescript';

/** The tables of the fee collection from parents. */
const FEE_TABLES =
  'payments|invoices|receipts|payment_allocations|fee_structures|mpesa_transactions';
/** A write to one of them through the ORM, by dot or by bracket. */
const ORM_WRITE = new RegExp(
  `(?:\\.|\\[\\s*['"\`])(?:${FEE_TABLES})(?:['"\`]\\s*\\])?\\s*\\.\\s*` +
    '(?:create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)\\b',
);
/** The same by SQL, in either case, with or without quotes and schema. */
const SQL_WRITE = new RegExp(
  `\\b(?:INSERT\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+(?:"?public"?\\.)?"?(?:${FEE_TABLES})(?![\\w])`,
  'i',
);
const writesFeeTable = (source: string) =>
  ORM_WRITE.test(source) || SQL_WRITE.test(source);

/** The money tables of what a school pays the platform. */
const PLATFORM_TABLES = 'subscription_invoices|subscription_payments';
const PLATFORM_ORM_WRITE = new RegExp(
  ORM_WRITE.source.replace(FEE_TABLES, PLATFORM_TABLES),
);
const PLATFORM_SQL_WRITE = new RegExp(
  SQL_WRITE.source.replace(FEE_TABLES, PLATFORM_TABLES),
  'i',
);
/** Files that are the platform side by their place, whatever they write. */
const PLATFORM_PATH =
  /^(?:platform-payments\/|platform\/platform-billing|finance\/(?:subscription-|finance-subscription|finance-platform-|platform-invoice-))/;
export const isPlatformFile = (file: string, source: string) =>
  PLATFORM_PATH.test(file) ||
  PLATFORM_ORM_WRITE.test(source) ||
  PLATFORM_SQL_WRITE.test(source);

/** The module a node loads, and whether TypeScript keeps the load. */
function loaded(node: ts.Node) {
  if (ts.isImportDeclaration(node)) {
    const clause = node.importClause;
    const named = clause?.namedBindings;
    const erased =
      !!clause?.isTypeOnly ||
      (!clause?.name &&
        !!named &&
        ts.isNamedImports(named) &&
        named.elements.every((element) => element.isTypeOnly));
    return { from: node.moduleSpecifier, value: !erased };
  }
  if (ts.isExportDeclaration(node))
    return { from: node.moduleSpecifier, value: !node.isTypeOnly };
  if (
    ts.isImportEqualsDeclaration(node) &&
    ts.isExternalModuleReference(node.moduleReference)
  )
    return { from: node.moduleReference.expression, value: !node.isTypeOnly };
  if (
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
  )
    return { from: node.arguments[0], value: true };
  return undefined;
}

/** Imports of one file by relative or `src/` path, static or at run time. */
function imports(
  file: string,
  source: string,
  sources: ReadonlyMap<string, string>,
) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: { target: string; value: boolean }[] = [];
  const visit = (node: ts.Node) => {
    const edge = loaded(node);
    if (edge?.from && ts.isStringLiteralLike(edge.from)) {
      const path = edge.from.text;
      const base = path.startsWith('.')
        ? posix.join(posix.dirname(file), path)
        : path.startsWith('src/')
          ? path.slice(4)
          : undefined;
      const target = [`${base}.ts`, `${base}/index.ts`].find((candidate) =>
        sources.has(candidate),
      );
      if (target) found.push({ target, value: edge.value });
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

/** TEST ONLY: which files cross the fee-collection / platform-payment line. */
export function boundaryCrossings(sources: ReadonlyMap<string, string>) {
  const files = [...sources.keys()];
  const platformFiles = files.filter((file) =>
    isPlatformFile(file, sources.get(file)!),
  );
  const platform = new Set(platformFiles);
  const feeWriters = files.filter((file) => writesFeeTable(sources.get(file)!));
  const edges = new Map(
    files.map((file) => [file, imports(file, sources.get(file)!, sources)]),
  );
  /** Direct imports of any kind, then whatever is loaded at run time. */
  const reached = (start: string) => {
    const seen = new Set(edges.get(start)!.map((edge) => edge.target));
    const queue = edges.get(start)!.filter((edge) => edge.value);
    for (const edge of queue)
      for (const next of edges.get(edge.target)!)
        if (next.value && !seen.has(next.target)) {
          seen.add(next.target);
          queue.push(next);
        }
    return [...seen];
  };
  const fee = new Set(feeWriters);
  const crossings = [
    ...platformFiles
      .filter((file) => writesFeeTable(sources.get(file)!))
      .map((file) => `${file} writes a school fee table`),
    ...platformFiles.flatMap((file) =>
      reached(file)
        .filter((target) => fee.has(target))
        .map((target) => `${file} -> ${target}`),
    ),
    ...feeWriters.flatMap((file) =>
      reached(file)
        .filter((target) => platform.has(target))
        .map((target) => `${file} -> ${target}`),
    ),
  ];
  return { feeWriters, platformFiles, crossings };
}
