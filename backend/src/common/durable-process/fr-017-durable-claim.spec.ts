// INV-VERIFY-024-CLASS: Enumerates every feature-15 module source and asserts no file contains a fire-and-forget write or swallowed failure.
/**
 * FR-017 (feature 15): no process-local state, fire-and-forget write, single
 * PUT success or provider acceptance is treated as durable evidence; every
 * durable claim is backed by an awaited, committed database row.
 *
 * Part 1 scans the feature-15 modules' source with the TypeScript AST.
 * Part 2 proves, with controlled promises, that the two shared durability
 * primitives (the idempotency completion record and the external-effect
 * pre-attempt) release nothing before their write has committed.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of } from 'rxjs';
import { IdempotencyInterceptor } from '../interceptors/idempotency.interceptor';
import { runExternalEffectOnce } from '../../audit/integrity/audit-preattempt.helper';
import type { PrismaService } from '../../prisma/prisma.service';

const SRC = path.join(__dirname, '..', '..');
const MODULES = [
  'files/lifecycle',
  'files/usage',
  'communication/announcement-versions',
  'messages/message-versions',
  'release-activation',
  'audit/integrity',
  'queues/durable-lease',
];

/** A call whose loss would lose a durable record if it were not awaited. */
const DURABLE_CALL =
  /(^|\.)(prisma|tx|db|client)\.|\$transaction|\$executeRaw|appendAuditFact|runAuditedTransaction|runExternalEffectOnce|reconcilePreAttempt|withNaturalKeyLock|recordReleaseTransitionFailure/;

function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (
        entry.name.endsWith('.ts') &&
        !entry.name.endsWith('.spec.ts') &&
        !entry.name.endsWith('.spec-helper.ts')
      ) {
        out.push(full);
      }
    }
  };
  for (const m of MODULES) walk(path.join(SRC, m));
  return out;
}

interface Violation {
  file: string;
  line: number;
  rule: string;
}

function isSwallowingCatch(call: ts.CallExpression): boolean {
  if (!ts.isPropertyAccessExpression(call.expression)) return false;
  if (call.expression.name.text !== 'catch') return false;
  const handler = call.arguments[0];
  if (
    !handler ||
    !(ts.isArrowFunction(handler) || ts.isFunctionExpression(handler))
  ) {
    return false;
  }
  const body = handler.body;
  if (ts.isBlock(body)) return body.statements.length === 0;
  return (
    body.kind === ts.SyntaxKind.UndefinedKeyword ||
    (ts.isIdentifier(body) && body.text === 'undefined') ||
    body.kind === ts.SyntaxKind.NullKeyword
  );
}

function enclosingFunction(node: ts.Node): ts.Node | undefined {
  let cur: ts.Node | undefined = node.parent;
  while (cur) {
    if (ts.isFunctionLike(cur)) return cur;
    cur = cur.parent;
  }
  return undefined;
}

export function scanDurableClaims(
  files: string[],
  read: (file: string) => string = (file) => fs.readFileSync(file, 'utf8'),
): Violation[] {
  const violations: Violation[] = [];
  for (const file of files) {
    const text = read(file);
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
    const report = (node: ts.Node, rule: string) =>
      violations.push({
        file: path.relative(SRC, file),
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        rule,
      });
    const visit = (node: ts.Node) => {
      // 1. A durable call used as a bare statement is fire-and-forget.
      if (
        ts.isExpressionStatement(node) &&
        ts.isCallExpression(node.expression)
      ) {
        const callee = node.expression.expression.getText(sf);
        if (DURABLE_CALL.test(callee)) report(node, 'un-awaited durable write');
      }
      // 2. `void promise` discards the outcome.
      if (ts.isVoidExpression(node) && ts.isCallExpression(node.expression)) {
        report(node, 'void-discarded promise');
      }
      // 3. `.then(...)` chains decide outside the awaited flow.
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 'then'
      ) {
        report(node, '.then() instead of await');
      }
      // 4. A catch that swallows silently hides a lost durable write.
      if (ts.isCallExpression(node) && isSwallowingCatch(node)) {
        report(node, 'silently swallowed failure');
      }
      // 5. Process-local maps outside a function body survive only in one
      //    serverless instance and are never durable evidence.
      if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ['Map', 'WeakMap'].includes(node.expression.text)
      ) {
        const fn = enclosingFunction(node);
        if (!fn || ts.isPropertyDeclaration(node.parent)) {
          report(node, 'process-local Map as state');
        }
      }
      // 6. Timers defer work past the response on a freezing instance.
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        ['setTimeout', 'setImmediate', 'setInterval'].includes(
          node.expression.text,
        )
      ) {
        report(node, 'deferred timer work');
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return violations;
}

describe('FR-017 durable claims in feature-15 modules (static)', () => {
  const files = sourceFiles();

  it('scans every feature-15 module', () => {
    for (const m of MODULES) {
      expect(
        files.some((f) =>
          f.includes(`${path.sep}${m.split('/').join(path.sep)}${path.sep}`),
        ),
      ).toBe(true);
    }
  });

  it('finds no fire-and-forget write, discarded promise, swallowed failure or process-local state', () => {
    expect(scanDurableClaims(files)).toEqual([]);
  });

  it('detects each forbidden shape (the scanner is not vacuous)', () => {
    const probe = path.join(SRC, 'fr-017-probe.ts');
    const source = [
      'const seen = new Map<string, boolean>();',
      'class C { cache = new Map(); }',
      'async function f(prisma: any, tx: any) {',
      '  prisma.audit_facts.create({ data: {} });',
      '  void tx.$transaction(async () => 1);',
      '  prisma.x.update({}).then(() => 1);',
      '  await prisma.y.update({}).catch(() => undefined);',
      '  setTimeout(() => prisma.z.delete({}), 0);',
      '}',
    ].join('\n');
    {
      const rules = scanDurableClaims([probe], () => source).map((v) => v.rule);
      expect(rules).toEqual(
        expect.arrayContaining([
          'process-local Map as state',
          'un-awaited durable write',
          'void-discarded promise',
          '.then() instead of await',
          'silently swallowed failure',
          'deferred timer work',
        ]),
      );
      expect(
        rules.filter((r) => r === 'process-local Map as state'),
      ).toHaveLength(2);
    }
  });
});

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
const flush = () => new Promise((r) => setImmediate(r));

describe('FR-017 durable primitives release nothing before commit (behaviour)', () => {
  it('the idempotency response is emitted only after the completion row commits', async () => {
    const completion = deferred<object>();
    const prisma = {
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn(() => completion.promise),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
    } as unknown as PrismaService;
    const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
    const ctx = {
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          path: '/api/v1/x',
          headers: { 'idempotency-key': 'k' },
          user: { sub: 'u', tenant_id: 't' },
          body: {},
          query: {},
          params: {},
        }),
      }),
    } as unknown as ExecutionContext;
    const next: CallHandler = { handle: () => of({ ok: true }) };
    const emitted = jest.fn();
    interceptor.intercept(ctx, next).subscribe(emitted);
    await flush();
    expect(prisma.idempotency_keys.update).toHaveBeenCalled();
    expect(emitted).not.toHaveBeenCalled();
    completion.resolve({});
    await flush();
    expect(emitted).toHaveBeenCalledWith({ ok: true });
  });

  it('an external effect is dispatched only after its pre-attempt commits', async () => {
    const commit = deferred<void>();
    const order: string[] = [];
    const db = {
      audit_preattempts: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async () => {
        order.push('pre-attempt:begin');
        await commit.promise;
        order.push('pre-attempt:committed');
        return true;
      }),
    };
    const dispatch = jest.fn(async () => {
      order.push('dispatch');
      return { kind: 'SUCCEEDED' as const };
    });
    const run = runExternalEffectOnce(
      db as never,
      {
        tenantId: 't',
        organizationId: 'o',
        effectId: 'e',
        intentId: 'i',
        operation: 'op',
        principalType: 'USER',
        principalId: 'u',
      },
      dispatch,
      jest.fn(),
    );
    await flush();
    expect(dispatch).not.toHaveBeenCalled();
    commit.resolve();
    await run;
    expect(order.indexOf('pre-attempt:committed')).toBeLessThan(
      order.indexOf('dispatch'),
    );
  });
});
