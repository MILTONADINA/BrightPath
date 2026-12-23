/**
 * BP-ERROR-CONTRACT-001 FR-003 with feature 30 FR-027: only the four
 * invite-an-approver refusals carry a school id in their details, and only
 * under the key their screen reads. Every other answer drops or redacts it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import * as ts from 'typescript';
import { filterException } from '../filters/error-envelope.fixture';
import { redactDetails } from './error-contract.redaction';
import {
  ERROR_REGISTRY,
  LEGACY_CODE_ALIASES,
  registryEntryFor,
  type ErrorRegistryEntry,
} from './error-contract.registry';

const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SCHOOL_KEYS = ['school_id', 'organizationId'] as const;
const INVITE_PROMPT: Readonly<Record<string, string>> = {
  'ALUMNI.POLICY.NAMED_APPROVER_REQUIRED': 'organizationId',
  'ALUMNI.POLICY.SELF_APPROVAL': 'organizationId',
  'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED': 'school_id',
  'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED': 'school_id',
};
const allowedFor = (code: string): string[] =>
  INVITE_PROMPT[code] ? [INVITE_PROMPT[code]] : [];

class ProvenRefusal extends BadRequestException {
  readonly provenNoEffect = true as const;
}

/** The school keys whose value reached the wire unredacted. */
const carried = (details: unknown): string[] =>
  SCHOOL_KEYS.filter((key) =>
    JSON.stringify(details ?? {}).includes(`"${key}":"${SCHOOL}"`),
  );

describe('AC1 a school id travels only on the invite-and-name codes', () => {
  const rows = ERROR_REGISTRY.map((entry): [string, ErrorRegistryEntry] => [
    entry.code,
    entry,
  ]);

  it.each(rows)(
    'AC1 %s cannot carry it even when its row allowlists the keys',
    (code, entry) => {
      const widened = {
        ...entry,
        details: [...entry.details, ...SCHOOL_KEYS],
      };
      const out = redactDetails(
        { school_id: SCHOOL, organizationId: SCHOOL },
        widened,
      );
      expect(carried(out)).toEqual(allowedFor(code));
    },
  );

  const emitted = [
    ...ERROR_REGISTRY.map((entry) => entry.code),
    ...Object.keys(LEGACY_CODE_ALIASES),
  ];

  it.each(emitted)('AC1 the filter answer for %s', (code) => {
    const answer = filterException(
      new ProvenRefusal({
        code,
        message: 'This operation is not available',
        details: { school_id: SCHOOL, organizationId: SCHOOL },
      }),
    );
    const bound = registryEntryFor(code)?.code ?? '';
    expect(carried(answer.body.error.details)).toEqual(allowedFor(bound));
  });

  it.each(Object.entries(INVITE_PROMPT))(
    'AC1 %s passes %s only as a school id, never another shape',
    (code, key) => {
      const entry = registryEntryFor(code);
      for (const value of [{ id: SCHOOL }, `school ${SCHOOL}`, [SCHOOL]]) {
        const out = redactDetails({ [key]: value }, entry);
        expect(JSON.stringify(out ?? {})).not.toContain(SCHOOL);
      }
    },
  );
});

/**
 * The unregistered pass-through (error-envelope.helper.ts) hands details on
 * unchanged, so the only protection there is that no other emitter puts a school
 * id into details. This reads the production sources for that.
 */
function productionFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return productionFiles(path);
    return entry.name.endsWith('.ts') &&
      !/\.(spec|test|spec-helper|d)\.ts$/.test(entry.name)
      ? [path]
      : [];
  });
}

const SCHOOL_PROPERTIES = new Set([
  'school_id',
  'organizationId',
  'organization_id',
]);

function namesSchool(literal: ts.ObjectLiteralExpression): boolean {
  return literal.properties.some(
    (property) =>
      property.name !== undefined &&
      SCHOOL_PROPERTIES.has(property.name.getText()),
  );
}

/** True when the literal is a refusal payload: `details`, a prompt, a DomainException argument. */
function isDetails(literal: ts.ObjectLiteralExpression): boolean {
  let node: ts.Node = literal;
  while (ts.isParenthesizedExpression(node.parent)) node = node.parent;
  const parent = node.parent;
  if (ts.isPropertyAssignment(parent))
    return parent.name.getText() === 'details';
  if (ts.isNewExpression(parent))
    return parent.expression.getText() === 'DomainException';
  if (ts.isArrowFunction(parent) && ts.isVariableDeclaration(parent.parent))
    return /Prompt$/.test(parent.parent.name.getText());
  return false;
}

function emitsSchool(path: string): boolean {
  const text = readFileSync(path, 'utf8');
  if (!/details|Prompt|DomainException/.test(text)) return false;
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  let found = false;
  const visit = (node: ts.Node): void => {
    if (
      ts.isObjectLiteralExpression(node) &&
      namesSchool(node) &&
      isDetails(node)
    )
      found = true;
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

it('AC1 only the two approval refusals put a school id into refusal details', () => {
  const root = join(__dirname, '..', '..');
  expect(
    productionFiles(root)
      .filter(emitsSchool)
      .map((path) => relative(root, path))
      .sort(),
  ).toEqual([
    'alumni-outcomes/governed-evidence/evidence-guard.ts',
    'alumni/governed-policies/governed-policy-helper.ts',
  ]);
});
