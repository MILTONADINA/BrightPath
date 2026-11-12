import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import * as ts from 'typescript';
import { isAuthorityFieldName } from '../validation/authority-field-denylist';

/**
 * Spec-support AST scans for feature 53 (BPB-API-DTO-ERRORS) that turn the
 * CI-script-only checks into Jest anchors over 100 percent of backend source:
 *
 * - FR-002 / R-3: no source file constructs its own ValidationPipe, applies
 *   @UsePipes, or switches `whitelist` / `forbidNonWhitelisted` off, because
 *   any of those would replace or weaken the one global pipe.
 * - FR-002: a nested DTO property declares BOTH @ValidateNested and
 *   class-transformer @Type, otherwise its unknown nested fields are never
 *   inspected (the pipe sees a plain object, not a DTO instance).
 * - FR-004: no route reads a caller-supplied authority field through a named
 *   @Param / @Query / @Body / @Headers extractor (the global whitelist cannot
 *   see a named extractor, so the denylist would be bypassed).
 *
 * Pure file reads: no I/O beyond src, no network, no database.
 */
export interface SourceFinding {
  /** Stable identity used in shrink-only baselines. */
  id: string;
  file: string;
  kind: string;
}

/** The one file allowed to construct the global validation pipe. */
const PIPE_HOME = join('common', 'validation', 'brightpath-validation.pipe.ts');
const NAMED_EXTRACTORS = new Set(['Param', 'Query', 'Body', 'Headers']);

function isProductionSource(target: string): boolean {
  return (
    target.endsWith('.ts') &&
    !target.endsWith('.d.ts') &&
    !target.endsWith('.spec.ts') &&
    !target.endsWith('.spec-helper.ts') &&
    !target.includes(join('common', 'testing'))
  );
}

export function productionSourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...productionSourceFiles(target));
    else if (isProductionSource(target)) files.push(target);
  }
  return files.sort();
}

function parse(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

function calleeName(expression: ts.Expression): string | undefined {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return undefined;
}

function decoratorCall(
  decorator: ts.Decorator,
): { name: string | undefined; args: readonly ts.Expression[] } {
  const expression = decorator.expression;
  if (ts.isCallExpression(expression)) {
    return {
      name: calleeName(expression.expression),
      args: expression.arguments,
    };
  }
  return { name: calleeName(expression), args: [] };
}

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function enclosingName(node: ts.Node): string {
  let current: ts.Node | undefined = node;
  const names: string[] = [];
  while (current) {
    if (
      (ts.isClassDeclaration(current) ||
        ts.isMethodDeclaration(current) ||
        ts.isFunctionDeclaration(current)) &&
      current.name &&
      ts.isIdentifier(current.name)
    ) {
      names.unshift(current.name.text);
    }
    current = current.parent;
  }
  return names.join('.') || '(module)';
}

/** A property assignment that switches a whitelist option off. */
function disablesWhitelist(node: ts.Node): string | undefined {
  if (!ts.isPropertyAssignment(node)) return undefined;
  const key = ts.isIdentifier(node.name)
    ? node.name.text
    : ts.isStringLiteral(node.name)
      ? node.name.text
      : undefined;
  if (key !== 'whitelist' && key !== 'forbidNonWhitelisted') return undefined;
  return node.initializer.kind === ts.SyntaxKind.FalseKeyword ? key : undefined;
}

/** FR-002 / R-3: local pipes and whitelist switches anywhere in src. */
export function scanValidationPipeOverrides(srcRoot: string): SourceFinding[] {
  const findings: SourceFinding[] = [];
  for (const file of productionSourceFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (
      !/ValidationPipe|UsePipes|whitelist|forbidNonWhitelisted/.test(text)
    ) {
      continue;
    }
    const rel = relative(srcRoot, file);
    const visit = (node: ts.Node): void => {
      if (
        ts.isNewExpression(node) &&
        calleeName(node.expression) === 'ValidationPipe' &&
        rel !== PIPE_HOME
      ) {
        findings.push({
          id: `${rel}::${enclosingName(node)}:new-validation-pipe`,
          file: rel,
          kind: 'new-validation-pipe',
        });
      }
      if (ts.isDecorator(node) && decoratorCall(node).name === 'UsePipes') {
        findings.push({
          id: `${rel}::${enclosingName(node)}:use-pipes`,
          file: rel,
          kind: 'use-pipes',
        });
      }
      const disabled = disablesWhitelist(node);
      if (disabled) {
        findings.push({
          id: `${rel}::${enclosingName(node)}:${disabled}-false`,
          file: rel,
          kind: `${disabled}-false`,
        });
      }
      ts.forEachChild(node, visit);
    };
    visit(parse(file, text));
  }
  return findings;
}

/** FR-002: nested DTO properties without both @ValidateNested and @Type. */
export function scanNestedValidation(srcRoot: string): SourceFinding[] {
  const findings: SourceFinding[] = [];
  for (const file of productionSourceFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('ValidateNested')) continue;
    const rel = relative(srcRoot, file);
    const visit = (node: ts.Node): void => {
      if (ts.isClassDeclaration(node) && node.name) {
        for (const member of node.members) {
          if (!ts.isPropertyDeclaration(member)) continue;
          if (!ts.isIdentifier(member.name)) continue;
          const names = new Set(
            decoratorsOf(member).map((d) => decoratorCall(d).name),
          );
          if (names.has('ValidateNested') && !names.has('Type')) {
            findings.push({
              id: `${rel}::${node.name.text}.${member.name.text}:nested-without-type`,
              file: rel,
              kind: 'nested-without-type',
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(parse(file, text));
  }
  return findings;
}

/** FR-004: named route extractors that read an authority field. */
export function scanAuthorityRouteParameters(
  srcRoot: string,
): SourceFinding[] {
  const findings: SourceFinding[] = [];
  for (const file of productionSourceFiles(srcRoot)) {
    if (!/controller[^/]*\.ts$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    const rel = relative(srcRoot, file);
    const visit = (node: ts.Node): void => {
      if (ts.isParameter(node)) {
        for (const decorator of decoratorsOf(node)) {
          const { name, args } = decoratorCall(decorator);
          const first = args[0];
          if (
            name &&
            NAMED_EXTRACTORS.has(name) &&
            first &&
            ts.isStringLiteralLike(first) &&
            isAuthorityFieldName(first.text)
          ) {
            const where = name.toLowerCase();
            findings.push({
              id: `${rel}::${enclosingName(node)}:${where}:${first.text}`,
              file: rel,
              kind: `authority-${where}`,
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(parse(file, text));
  }
  return findings;
}

/** Ids, de-duplicated and sorted, for a shrink-only baseline. */
export function findingIds(findings: readonly SourceFinding[]): string[] {
  return [...new Set(findings.map((finding) => finding.id))].sort();
}
