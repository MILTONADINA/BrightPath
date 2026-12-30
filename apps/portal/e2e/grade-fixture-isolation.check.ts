import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
const parse = (name: string) =>
  ts.createSourceFile(name, source(name), ts.ScriptTarget.Latest, true);
function findNode<T extends ts.Node>(root: ts.Node, select: (node: ts.Node) => node is T): T {
  if (select(root)) return root;
  let found: T | undefined;
  root.forEachChild((node) => {
    if (!found) {
      try {
        found = findNode(node, select);
      } catch {
        /* Continue looking in sibling nodes. */
      }
    }
  });
  assert.ok(found, 'the source construct under test must exist');
  return found;
}

function submission() {
  const file = parse('list-a-teacher-grades.ts');
  const call = findNode(
    file,
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) &&
      node.expression.getText(file) === 'test' &&
      ts.isStringLiteral(node.arguments[0]) &&
      node.arguments[0].text.startsWith('BP-GRADE-SUBMIT-001:')
  );
  const body = call.arguments[1];
  assert.ok(ts.isArrowFunction(body));
  const parameter = body.parameters[0].name;
  assert.ok(ts.isObjectBindingPattern(parameter));
  return {
    file,
    body,
    bindings: parameter.elements.map((element) => ({
      fixture: (element.propertyName ?? element.name).getText(file),
      local: element.name.getText(file),
    })),
  };
}

type ProbeContext = {
  principal?: string;
  newPage: () => Promise<ProbePage>;
  close: () => Promise<void>;
};
type ProbePage = { context: () => ProbeContext };
const context = (): ProbeContext => {
  const value: ProbeContext = {
    newPage: async () => ({ context: () => value }),
    close: async () => {},
  };
  return value;
};
type Use = (page: ProbePage) => Promise<void>;
type Dependencies = {
  page: ProbePage;
  browser: { newContext: () => Promise<ProbeContext> };
  baseURL: string;
  freshSignIn: boolean;
  readOnlyJourneys: boolean;
};
type Fixture = [(deps: Dependencies, use: Use, info: object) => Promise<void>, object];

async function resolveSubmission() {
  const file = parse('auth.fixture.ts');
  const extension = findNode(
    file,
    (node): node is ts.CallExpression =>
      ts.isCallExpression(node) && node.expression.getText(file) === 'base.extend'
  );
  const separate = findNode(
    file,
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'separateContextPage'
  );
  // Execute the actual fixture callbacks and context allocator, not their credential/session code.
  // No auth.fixture import, environment access, secret-file reads, browser or network is involved.
  const program = `${separate.getText(file)}\nconst fixtures = ${extension.arguments[0].getText(file)}; fixtures;`;
  const fixtures = runInNewContext(
    ts.transpileModule(program, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      SIGN_IN_FIXTURE_TIMEOUT_MS: 75_000,
      authenticatedPage: async (page: ProbePage, use: Use, principal: string) => {
        page.context().principal = principal;
        await use(page);
      },
    }
  ) as Record<string, Fixture>;
  const defaultContext = context();
  const dependencies: Dependencies = {
    page: await defaultContext.newPage(),
    browser: { newContext: async () => context() },
    baseURL: 'http://localhost:8080',
    freshSignIn: false,
    readOnlyJourneys: false,
  };
  const pages = new Map<string, ProbePage>();
  const bindings = submission().bindings;
  async function resolve(index: number): Promise<void> {
    const binding = bindings[index];
    if (!binding) return;
    const fixture = fixtures[binding.fixture];
    assert.ok(fixture, `real fixture ${binding.fixture} exists`);
    await fixture[0](
      dependencies,
      async (page) => {
        pages.set(binding.fixture, page);
        await resolve(index + 1);
      },
      {}
    );
  }
  await resolve(0);
  const teacher = pages.get('teacherPage');
  const administrator = pages.get(
    bindings.find((binding) => binding.fixture.startsWith('admin'))?.fixture ?? ''
  );
  assert.ok(teacher);
  assert.ok(administrator);
  return { teacher, administrator };
}

describe('BP-GRADE-SUBMIT-001 fixture isolation', () => {
  it('resolves the teacher and audit administrator to distinct pages', async () => {
    const { teacher, administrator } = await resolveSubmission();
    assert.notEqual(
      teacher,
      administrator,
      'teacherPage === audit administrator page replaces the teacher session'
    );
  });
  it('resolves the teacher and audit administrator to distinct contexts', async () => {
    const { teacher, administrator } = await resolveSubmission();
    assert.notEqual(
      teacher.context(),
      administrator.context(),
      'separate tabs must not share session cookies'
    );
  });
  it('keeps the teacher principal after administrator setup', async () => {
    const { teacher, administrator } = await resolveSubmission();
    assert.equal(teacher.context().principal, 'teacher');
    assert.equal(administrator.context().principal, 'admin');
  });
  it('keeps submission and read-back on the teacher and audit search on the separate administrator', () => {
    const { file, body, bindings } = submission();
    assert.deepEqual(bindings, [
      { fixture: 'teacherPage', local: 'page' },
      { fixture: 'adminSeparatePage', local: 'adminSeparatePage' },
    ]);
    const text = body.getText(file);
    assert.match(text, /captureAuditMutation\(page, 'grade-submit'/);
    assert.match(text, /await page\.reload\(/);
    assert.match(text, /const reread = await openAssessment\(page\)/);
    assert.match(text, /expectAuditSearchFindsMutation\(adminSeparatePage, mutation\)/);
    assert.match(text, /expect\(page,[\s\S]*?\)\.not\.toBe\(\s*adminSeparatePage\s*\)/);
    assert.match(
      text,
      /expect\(page\.context\(\),[\s\S]*?\)\.not\.toBe\(\s*adminSeparatePage\.context\(\)\s*\)/
    );
  });
});
