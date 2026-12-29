// AC-8 (spec.md): does symbol reference lead from each cited portal call to code the entry point imports?
// Reads JSON {"root": dir, "cites": ["path:line", ...]} on stdin and writes {cite: {reached, dead_ends}}.
'use strict';
const fs = require('fs');
const path = require('path');
const ts = require(require.resolve('typescript', { paths: [path.resolve(__dirname, '../../../apps/portal')] }));

const { root, cites } = JSON.parse(fs.readFileSync(0, 'utf8'));
const portal = path.join(root, 'apps/portal');
const rel = (file) => path.relative(root, file);
const isProduct = (file) =>
  file.startsWith(path.join(portal, 'src') + path.sep) &&
  !/(\/|\.)(tests?|__tests__|testing|spec)(\/|\.)|\.d\.ts$/.test(rel(file));

const configPath = ['tsconfig.app.json', 'tsconfig.json']
  .map((name) => path.join(portal, name))
  .find((file) => fs.existsSync(file));
const config = ts.readConfigFile(configPath, ts.sys.readFile).config;
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, portal);
const files = parsed.fileNames.filter(isProduct);
const service = ts.createLanguageService({
  getScriptFileNames: () => files,
  getScriptVersion: () => '1',
  getScriptSnapshot: (file) =>
    fs.existsSync(file) ? ts.ScriptSnapshot.fromString(fs.readFileSync(file, 'utf8')) : undefined,
  getCurrentDirectory: () => portal,
  getCompilationSettings: () => parsed.options,
  getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
});
const program = service.getProgram();

// The module specifier a node loads at run time, else undefined (type-only imports load nothing).
function loads(node) {
  if (ts.isImportDeclaration(node)) {
    return node.importClause && node.importClause.isTypeOnly ? undefined : node.moduleSpecifier.text;
  }
  if (ts.isExportDeclaration(node)) {
    return node.isTypeOnly || !node.moduleSpecifier ? undefined : node.moduleSpecifier.text;
  }
  const dynamic = ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;
  return dynamic && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]) ? node.arguments[0].text : undefined;
}

function importedFrom(entry) {
  const found = new Set();
  const queue = [entry];
  while (queue.length) {
    const file = queue.pop();
    const source = program.getSourceFile(file);
    if (found.has(file) || !source) continue;
    found.add(file);
    const visit = (node) => {
      const specifier = loads(node);
      if (specifier) {
        const hit = ts.resolveModuleName(specifier, file, parsed.options, ts.sys).resolvedModule;
        if (hit && isProduct(hit.resolvedFileName)) queue.push(hit.resolvedFileName);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

const entry = path.join(portal, 'src/main.tsx');
if (!program.getSourceFile(entry)) throw new Error('reach.cjs: no entry point at ' + rel(entry));
const loaded = importedFrom(entry);

const isDeclaration = (node) =>
  (ts.isFunctionDeclaration(node) ||
    ts.isClassDeclaration(node) ||
    ts.isVariableDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isPropertyAssignment(node)) &&
  node.name &&
  ts.isIdentifier(node.name);

const isFunctionMember = (node) =>
  ts.isMethodDeclaration(node) ||
  (ts.isPropertyAssignment(node) &&
    (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)));

const functionOf = (node) => {
  if (ts.isFunctionDeclaration(node)) return node;
  const value = ts.isVariableDeclaration(node) && node.initializer;
  return value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) ? value : undefined;
};

// local name -> properties of the object(s) the function returns that hand that local out.
function returnedMembers(fn) {
  const members = new Map();
  const add = (name, property) => members.set(name, [...(members.get(name) || []), property]);
  const walk = (node) => {
    if (ts.isFunctionLike(node) && node !== fn) return;
    let value = ts.isReturnStatement(node) && node.expression;
    while (value && ts.isParenthesizedExpression(value)) value = value.expression;
    for (const property of value && ts.isObjectLiteralExpression(value) ? value.properties : []) {
      if (ts.isShorthandPropertyAssignment(property)) add(property.name.text, property);
      if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name)) {
        let from = property.initializer;
        while (ts.isPropertyAccessExpression(from)) from = from.expression;
        if (ts.isIdentifier(from)) add(from.text, property);
      }
    }
    ts.forEachChild(node, walk);
  };
  walk(fn);
  return members;
}

const enclosingFunction = (node) => {
  let parent = node.parent;
  while (parent && !ts.isFunctionLike(parent)) parent = parent.parent;
  return parent;
};

// The properties that return this local from its enclosing function, if it is such a local.
function returnedAs(declaration) {
  if (!ts.isVariableDeclaration(declaration) && !ts.isFunctionDeclaration(declaration)) return [];
  const fn = enclosingFunction(declaration);
  return (fn && returnedMembers(fn).get(declaration.name.text)) || [];
}

// The declaration that holds a position: a local its function returns, a method of an object
// or class, else the top-level one.
function owner(source, position) {
  const chain = [];
  const walk = (node) => {
    // `const name = ...` belongs to name from the keyword on.
    const only = ts.isVariableDeclaration(node) && node.parent.declarations && node.parent.declarations.length === 1;
    if (position < (only ? node.parent : node).getStart(source) || position >= node.getEnd()) return;
    if (isDeclaration(node)) chain.push(node);
    ts.forEachChild(node, walk);
  };
  ts.forEachChild(source, walk);
  const top = chain[0];
  if (!top) return undefined;
  const member = chain.find(
    (node) => node !== top && enclosingFunction(node) === functionOf(top) && returnedAs(node).length,
  );
  if (member) return member;
  const container =
    ts.isClassDeclaration(top) ||
    (ts.isVariableDeclaration(top) && top.initializer && !ts.isArrowFunction(top.initializer));
  return (container && chain.find(isFunctionMember)) || top;
}

const isImportOrReExport = (source, position) => {
  let innermost = source;
  const walk = (node) => {
    if (position >= node.getStart(source) && position < node.getEnd()) {
      innermost = node;
      ts.forEachChild(node, walk);
    }
  };
  ts.forEachChild(source, walk);
  for (let node = innermost; node; node = node.parent) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeQueryNode(node)) return true;
  }
  return false;
};

// A lazily loaded page has no reference by name, so a loaded default-exported component counts.
function isLoadedPage(declaration) {
  const source = declaration.getSourceFile();
  if (!source.fileName.endsWith('.tsx') || !loaded.has(source.fileName)) return false;
  if (!/^[A-Z]/.test(declaration.name.text)) return false;
  const inline = ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Default;
  return Boolean(inline) || source.statements.some(
    (statement) => ts.isExportAssignment(statement) && statement.expression.getText(source).includes(declaration.name.text),
  );
}

function trace(file, line) {
  const source = program.getSourceFile(file);
  if (!source) throw new Error('reach.cjs: not a portal product file: ' + rel(file));
  const start = source.getPositionOfLineAndCharacter(line - 1, 0);
  const first = owner(source, start + source.text.slice(start).search(/\S/));
  // A call at module level runs when the module is loaded.
  if (!first) return { reached: loaded.has(file), dead_ends: loaded.has(file) ? [] : [rel(file) + ' (not imported)'] };
  const seen = new Set();
  const keyOf = (node) => node.getSourceFile().fileName + ':' + node.name.getStart(node.getSourceFile());
  const todo = [first];
  const deadEnds = [];
  while (todo.length) {
    const declaration = todo.shift();
    const home = declaration.getSourceFile();
    const at = declaration.name.getStart(home);
    if (seen.has(keyOf(declaration))) continue;
    seen.add(keyOf(declaration));
    if (isLoadedPage(declaration)) return { reached: true, dead_ends: [] };
    let users = 0;
    const handedOut = returnedAs(declaration);
    for (const use of service.getReferencesAtPosition(home.fileName, at) || []) {
      if (!isProduct(use.fileName) || (use.fileName === home.fileName && use.textSpan.start === at)) continue;
      const user = program.getSourceFile(use.fileName);
      if (isImportOrReExport(user, use.textSpan.start)) continue;
      // Returning a local hands it out; only a use of that member by a caller reaches it.
      const property = handedOut.find(
        (node) => node.getSourceFile() === user && use.textSpan.start >= node.getStart(user) && use.textSpan.start < node.end,
      );
      if (property) {
        users += 1;
        todo.push(property);
        continue;
      }
      const next = owner(user, use.textSpan.start);
      // A reference back into what was already followed leads nowhere new.
      if (next && seen.has(keyOf(next))) continue;
      if (!next) {
        if (loaded.has(use.fileName)) return { reached: true, dead_ends: [] };
        continue;
      }
      users += 1;
      todo.push(next);
    }
    if (!users) {
      const imported = loaded.has(home.fileName) ? '' : ' (not imported)';
      deadEnds.push(`${rel(home.fileName)}#${declaration.name.text}${imported}`);
    }
  }
  return { reached: false, dead_ends: [...new Set(deadEnds)].sort() };
}

const answer = {};
for (const cite of cites) {
  const [file, line] = cite.split(':');
  answer[cite] = trace(path.join(root, file), Number(line));
}
process.stdout.write(JSON.stringify(answer));
