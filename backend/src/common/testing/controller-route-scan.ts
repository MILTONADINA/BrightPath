import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import ts = require('typescript');

/**
 * Spec-support AST scan of every route handler in every controller file
 * (feature 53 FR-001). A route is a method decorated with an HTTP verb inside
 * a class decorated @Controller; the scan records which request/response
 * schema decorators the route (or its class) declares.
 */
export interface ControllerRoute {
  /** Stable identity: `relative/path.ts::Class.method`. */
  id: string;
  file: string;
  className: string;
  method: string;
  verb: string;
  /** True when the route declares an explicit success response schema. */
  hasResponseSchema: boolean;
  /** Parameter decorated @Body() that is typed by a named class, if any. */
  bodyTypeName: string | undefined;
  hasBodyParameter: boolean;
  /** Route binds @ProjectedResponse / @ProjectResponseOnto (FR-006). */
  projectsResponse: boolean;
  /** Route answers 204 / declares no content, so it has no body to project. */
  noContent: boolean;
}

const HTTP_VERBS = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete']);
const RESPONSE_SCHEMA_DECORATORS = new Set([
  'ApiOkResponse',
  'ApiCreatedResponse',
  'ApiAcceptedResponse',
  'ApiNoContentResponse',
  'ApiResponse',
  'ProjectedResponse',
]);

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(target));
    else if (
      target.endsWith('.controller.ts') ||
      /controller[^/]*\.ts$/.test(target)
    ) {
      if (!target.endsWith('.spec.ts') && !target.endsWith('.d.ts')) {
        files.push(target);
      }
    }
  }
  return files;
}

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function nameOf(decorator: ts.Decorator): string | undefined {
  const e = decorator.expression;
  const callee = ts.isCallExpression(e) ? e.expression : e;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return undefined;
}

/** Whether a decorator declares a success schema, directly or via a helper. */
function declaresSuccessSchema(decorators: readonly ts.Decorator[]): boolean {
  return decorators.some((decorator) => {
    const name = nameOf(decorator);
    if (name && RESPONSE_SCHEMA_DECORATORS.has(name)) return true;
    // Project composites such as ApiStudentScopeResponses / ApiPaginated*.
    return Boolean(
      name && /^Api\w*(Ok|Created|Paginated|Success|Json)\w*$/.test(name),
    );
  });
}

export function scanControllerRoutes(srcRoot: string): ControllerRoute[] {
  const routes: ControllerRoute[] = [];
  for (const file of sourceFiles(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('@Controller')) continue;
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const rel = relative(srcRoot, file);
    const visit = (node: ts.Node): void => {
      if (
        ts.isClassDeclaration(node) &&
        node.name &&
        decoratorsOf(node).some((d) => nameOf(d) === 'Controller')
      ) {
        const classDeclares = declaresSuccessSchema(decoratorsOf(node));
        for (const member of node.members) {
          if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name))
            continue;
          const decorators = decoratorsOf(member);
          const verb = decorators
            .map(nameOf)
            .find((name): name is string => !!name && HTTP_VERBS.has(name));
          if (!verb) continue;
          let bodyTypeName: string | undefined;
          let hasBodyParameter = false;
          for (const parameter of member.parameters) {
            if (!decoratorsOf(parameter).some((d) => nameOf(d) === 'Body'))
              continue;
            hasBodyParameter = true;
            const bodyDecorator = decoratorsOf(parameter).find(
              (d) => nameOf(d) === 'Body',
            );
            const hasPipe =
              !!bodyDecorator &&
              ts.isCallExpression(bodyDecorator.expression) &&
              bodyDecorator.expression.arguments.length > 0;
            const type = parameter.type;
            if (type && ts.isTypeReferenceNode(type)) {
              bodyTypeName = type.typeName.getText(source);
            } else if (
              type &&
              hasPipe &&
              ts.isArrayTypeNode(type) &&
              ts.isTypeReferenceNode(type.elementType)
            ) {
              // An array body is validated per element by its explicit pipe
              // (for example BulkGradesArrayPipe).
              bodyTypeName = type.elementType.typeName.getText(source);
            }
          }
          routes.push({
            id: `${rel}::${node.name.text}.${member.name.text}`,
            file: rel,
            className: node.name.text,
            method: member.name.text,
            verb,
            hasResponseSchema:
              classDeclares || declaresSuccessSchema(decorators),
            bodyTypeName,
            hasBodyParameter,
            projectsResponse: decorators.some((d) => {
              const name = nameOf(d);
              return (
                name === 'ProjectedResponse' || name === 'ProjectResponseOnto'
              );
            }),
            noContent:
              decorators.some((d) => nameOf(d) === 'ApiNoContentResponse') ||
              decorators.some(
                (d) =>
                  nameOf(d) === 'HttpCode' &&
                  d.expression.getText(source).includes('204'),
              ),
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return routes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
