import { posix } from 'node:path';
import ts from 'typescript';

/** A write to a table of the fee collection from parents, by ORM or SQL. */
const FEE_WRITE =
  /\.(?:payments|invoices|receipts|payment_allocations)\.(?:create|createMany|update|updateMany|upsert|delete|deleteMany)\b|\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:public\.)?(?:payments|invoices|receipts|payment_allocations)\b/;
const PLATFORM = 'platform-payments/';

/** Relative imports of one file; `value` is false when TypeScript erases it. */
function imports(
  file: string,
  source: string,
  sources: ReadonlyMap<string, string>,
) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  return tree.statements.flatMap((node) => {
    if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node))
      return [];
    const from = node.moduleSpecifier;
    if (!from || !ts.isStringLiteral(from) || !from.text.startsWith('.'))
      return [];
    const base = posix.join(posix.dirname(file), from.text);
    const target = [`${base}.ts`, `${base}/index.ts`].find((path) =>
      sources.has(path),
    );
    const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
    const named = clause?.namedBindings;
    const erased = ts.isImportDeclaration(node)
      ? !!clause?.isTypeOnly ||
        (!clause?.name &&
          !!named &&
          ts.isNamedImports(named) &&
          named.elements.every((element) => element.isTypeOnly))
      : node.isTypeOnly;
    return target ? [{ target, value: !erased }] : [];
  });
}

/** TEST ONLY: which files cross the fee-collection / platform-payment line. */
export function boundaryCrossings(sources: ReadonlyMap<string, string>) {
  const files = [...sources.keys()];
  const platformFiles = files.filter((file) => file.startsWith(PLATFORM));
  const feeWriters = files.filter(
    (file) => !file.startsWith(PLATFORM) && FEE_WRITE.test(sources.get(file)!),
  );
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
      .filter((file) => FEE_WRITE.test(sources.get(file)!))
      .map((file) => `${file} writes a school fee table`),
    ...platformFiles.flatMap((file) =>
      reached(file)
        .filter((target) => fee.has(target))
        .map((target) => `${file} -> ${target}`),
    ),
    ...feeWriters.flatMap((file) =>
      reached(file)
        .filter((target) => target.startsWith(PLATFORM))
        .map((target) => `${file} -> ${target}`),
    ),
  ];
  return { feeWriters, platformFiles, crossings };
}
