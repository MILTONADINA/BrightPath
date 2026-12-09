import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = new URL('../', import.meta.url);

// Read a deliberately small constant-expression grammar, never execute backend
// modules (DTO decorators otherwise boot framework dependencies). Drift fails closed.
export function constant(source, name) {
  const ast = ts.createSourceFile('policy.ts', source, ts.ScriptTarget.Latest, true);
  if (ast.parseDiagnostics.length) throw new Error('Invalid policy source');
  let expression;
  for (const statement of ast.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText(ast) === name) expression = declaration.initializer;
    }
  }
  function value(node) {
    if (!node) throw new Error(`Missing policy constant ${name}`);
    if (ts.isStringLiteral(node)) return node.text;
    if (ts.isNumericLiteral(node)) return Number(node.text);
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
    if (ts.isObjectLiteralExpression(node)) {
      return Object.fromEntries(
        node.properties.map((property) => {
          if (!ts.isPropertyAssignment(property)) throw new Error('Unsupported policy property');
          return [
            property.name.getText(ast).replace(/^['"]|['"]$/g, ''),
            value(property.initializer),
          ];
        })
      );
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AsteriskToken) {
      const left = value(node.left);
      const right = value(node.right);
      if (typeof left === 'number' && typeof right === 'number') return left * right;
    }
    throw new Error(`Unsupported policy expression in ${name}`);
  }
  return value(expression);
}

export function readBucketCatalogue(base = root) {
  const read = (path) => readFileSync(new URL(path, base), 'utf8');
  const policy = read('backend/src/files/lifecycle/file-lifecycle-policy.ts');
  const dto = read('backend/src/files/dto/upload-url.dto.ts');
  return makeBucketCatalogue({
    buckets: constant(
      read('backend/src/files/file-bucket-policy.helper.ts'),
      'FILE_BUCKET_POLICIES'
    ),
    quarantine: constant(policy, 'FILE_QUARANTINE_BUCKET'),
    maxBytes: constant(policy, 'FILE_MAX_EXPECTED_BYTES'),
    allowed: Object.values(constant(dto, 'ALLOWED_MIME_TYPES')).flat(),
    denied: constant(dto, 'DENIED_MIME_TYPES'),
  });
}

export function makeBucketCatalogue({ buckets, quarantine, maxBytes, allowed, denied }) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 50 * 1024 * 1024) {
    throw new Error('Invalid file bucket size ceiling');
  }
  if (!Array.isArray(allowed) || !allowed.length || !Array.isArray(denied)) {
    throw new Error('Missing MIME policy');
  }
  const mimeTypes = [...new Set(allowed)].sort();
  if (
    mimeTypes.some(
      (mime) =>
        typeof mime !== 'string' ||
        !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(mime) ||
        denied.includes(mime)
    )
  ) {
    throw new Error('Unsafe MIME union');
  }
  if (
    !Array.isArray(buckets) ||
    !buckets.length ||
    !buckets.some((bucket) => bucket.name === quarantine)
  ) {
    throw new Error('Incomplete bucket catalogue: quarantine is required');
  }
  const names = new Set();
  return buckets.map((bucket) => {
    if (
      typeof bucket.name !== 'string' ||
      !/^[a-z0-9][a-z0-9-]*$/.test(bucket.name) ||
      names.has(bucket.name) ||
      bucket.isPublic !== false
    ) {
      throw new Error('Unsafe bucket catalogue');
    }
    names.add(bucket.name);
    return {
      id: bucket.name,
      name: bucket.name,
      public: false,
      file_size_limit: maxBytes,
      allowed_mime_types: mimeTypes,
    };
  });
}

export function bucketMatches(expected, observed) {
  return (
    observed?.id === expected.id &&
    observed.name === expected.name &&
    observed.public === false &&
    Number(observed.file_size_limit) === expected.file_size_limit &&
    Array.isArray(observed.allowed_mime_types) &&
    JSON.stringify([...observed.allowed_mime_types].sort()) ===
      JSON.stringify(expected.allowed_mime_types)
  );
}

export function planBuckets(catalogue, observed) {
  if (!Array.isArray(observed)) throw new Error('Invalid bucket inventory');
  if (observed.some((bucket) => bucket.public !== false))
    throw new Error('Bucket inventory contains a public or unclassified bucket');
  if (new Set(observed.map((bucket) => bucket.id)).size !== observed.length)
    throw new Error('Duplicate bucket inventory');
  return catalogue.filter((expected) => {
    const actual = observed.find((bucket) => bucket.id === expected.id);
    if (!actual) return true;
    if (!bucketMatches(expected, actual))
      throw new Error(`Bucket configuration drift: ${expected.name}`);
    return false;
  });
}

export const repositoryRoot = fileURLToPath(root);
