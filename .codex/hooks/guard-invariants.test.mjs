// Regression suite for the architecture-invariant PreToolUse guard.
//
// Why it exists: the hook was registered in .claude/settings.json and had no
// test at all. Nothing proved it still denied what it guards, and — the half
// that actually bit — nothing proved it ADMITS an ordinary declaration. Its
// money check refused `totalPages: number` under backend/src while silently
// allowing `amount!: number`, the dominant spelling of the very field it
// exists to catch. Both directions are asserted here.
//
// The hook is driven as a real subprocess, the way the harness runs it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'guard-invariants.mjs',
);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Assembled at runtime: a literal live-key prefix in this file would (rightly)
// be refused by the very hook under test.
const FAKE_LIVE_KEY = `sk_${'live'}_0123456789abcdefghij`;

function runHook(filePath, content, { tool = 'Write' } = {}) {
  const key = tool === 'Write' ? 'content' : 'new_string';
  const result = spawnSync(process.execPath, [HOOK], {
    cwd: REPO_ROOT,
    input: JSON.stringify({ tool_name: tool, tool_input: { file_path: filePath, [key]: content } }),
    encoding: 'utf8',
  });
  return { status: result.status, stderr: result.stderr ?? '' };
}

function abs(relativePath) {
  return path.join(REPO_ROOT, relativePath);
}

const DTO = abs('backend/src/finance/dto/new.dto.ts');

test('a float-typed money field is refused in every live spelling', () => {
  const denied = [
    'export class D { amount: number; }',
    'export class D { amount!: number; }',
    'export class D { amount?: number; }',
    'export class D { paidAmount!: number; }',
    'export class D { paymentAmount?: number; }',
    'export class D { refundAmount!: number; }',
    'export class D { totalAmount: number; }',
    'export class D { unitPrice!: number; }',
    'export class D { outstandingBalance?: number; }',
    'export class D { amountPaid!: number; }',
    'export class D { lateFee!: number; }',
    'export class D { grossSalary!: number; }',
  ];
  for (const content of denied) {
    const result = runHook(DTO, content);
    assert.equal(result.status, 2, `admitted: ${content}`);
    assert.match(result.stderr, /Float\/number-typed monetary field/);
  }
});

test('a float-typed money column is refused in the Prisma schema', () => {
  const result = runHook(abs('backend/prisma/schema.prisma'), 'model Invoice {\n  amount Float\n}\n');
  assert.equal(result.status, 2);
  assert.match(result.stderr, /monetary field \(amount\)/);
});

test('a Decimal money column is admitted', () => {
  const result = runHook(
    abs('backend/prisma/schema.prisma'),
    'model Invoice {\n  amount Decimal @db.Decimal(15, 2)\n}\n',
  );
  assert.equal(result.status, 0, result.stderr);
});

test('a cardinal, an index or an identifier is not money', () => {
  // Every one of these was refused by the old regex, or would be refused by a
  // naive `\w*fee\w*` widening. A guard that blocks ordinary declarations gets
  // worked around, which is how it stops guarding anything.
  const admitted = [
    '  totalPages: number;',
    '  totalCount: number;',
    '  feeStructureCount: number;',
    '  feeStructureIds: string[];',
    '  priceListId: number;',
    '  invoiceLineCount!: number;',
    '  balanceSheetPage?: number;',
    '  feePercentage!: number;',
    '  fee_count: number;',
  ];
  for (const content of admitted) {
    const result = runHook(DTO, content);
    assert.equal(result.status, 0, `refused: ${content} -> ${result.stderr}`);
  }
});

test('an explicit justification admits a number-typed money field', () => {
  const result = runHook(DTO, '  // justified: minor units, integer cents\n  amount!: number;\n');
  assert.equal(result.status, 0, result.stderr);
});

test('a backend spec file is exempt from the money check', () => {
  const result = runHook(abs('backend/src/finance/fees.service.spec.ts'), '  const amount: number = 1;');
  assert.equal(result.status, 0, result.stderr);
});

test('the money check fires from a worktree or sibling checkout path', () => {
  for (const prefix of [
    path.join(REPO_ROOT, '.claude/worktrees/portal-test-fixes'),
    path.join(path.dirname(REPO_ROOT), 'BrightPath-edge'),
  ]) {
    const result = runHook(path.join(prefix, 'backend/src/finance/dto/new.dto.ts'), '  amount!: number;');
    assert.equal(result.status, 2, `admitted from ${prefix}`);
  }
});

test('an ordinary backend edit is admitted', () => {
  const result = runHook(
    abs('backend/src/finance/fees.service.ts'),
    'const total = await this.prisma.invoice.count({ where: { tenant_id: tenantId } });\n',
    { tool: 'Edit' },
  );
  assert.equal(result.status, 0, result.stderr);
});

test('the other five invariants still deny', () => {
  const cases = [
    [abs('docs/notes.md'), `const key = "${FAKE_LIVE_KEY}";`, /secret\/credential/],
    [
      abs('apps/portal/src/pages/X.tsx'),
      'const { data } = await supabase.from("students").select();',
      /supabase\.from/,
    ],
    [abs('apps/flutter/lib/features/x.dart'), 'Navigator.push(context, route);', /Navigator\.push/],
    [abs('apps/portal/src/pages/X.tsx'), 'console.log("hi");', /console\.log/],
    [abs('backend/src/finance/fees.service.ts'), 'const x = y as any;', /as any/],
  ];
  for (const [filePath, content, expected] of cases) {
    const result = runHook(filePath, content);
    assert.equal(result.status, 2, `admitted ${filePath}: ${content}`);
    assert.match(result.stderr, expected);
  }
});
