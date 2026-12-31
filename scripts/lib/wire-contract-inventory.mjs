/**
 * INV-VERIFY-078 inventory: every Prisma Decimal / @db.Date field, and where it
 * leaves the API.
 *
 * Source of truth for models, fields, tables and scalar types is Prisma's own
 * DMMF (`Prisma.dmmf` of the generated client): there is no regex over
 * schema.prisma for discovery. The runtime DMMF drops `nativeType`, so the one
 * fact it cannot give (is a DateTime field `@db.Date`?) is read from the field's
 * own line inside the model block DMMF named, and the count of such lines is
 * cross-checked against every `@db.Date` token in the file so a field the
 * line-read missed fails the build instead of vanishing from the inventory.
 *
 * Mapping a field to the API is by evidence, not by name guessing:
 *   controller handler -> its response DTO (ProjectedResponse / ProjectResponseOnto /
 *   ApiOkResponse / ApiCreatedResponse type) -> the service method it calls
 *   (constructor-injected member, followed through same-class helpers) -> the Prisma
 *   delegates that method reaches (`x.<delegate>.<prismaMethod>(`). A field is
 *   mapped to a DTO property only when exactly one reached model owns a Decimal/Date
 *   field of that name and the DTO's openapi.json schema declares that property.
 *   Anything else is `unmapped`, with the file:line of the first Prisma call on the
 *   model (the place its row is read/written and so serialised), or NONE when no
 *   backend source touches the model.
 *
 * A REVIEWED RENAME (scripts/wire-contract-renames.json) is the one exception to
 * the name match. The entry names its `handlers` (Controller.method) and response
 * `dto`; EACH named handler must publish `published_as` on that DTO and its
 * service class must reach the entry's model. Every other column that claims the
 * same property there (a same-name column of ANY type on a reached model, or
 * another entry) must be listed in `also_published_by`: a Decimal/@db.Date one
 * by name, and mapped itself; any other as {column, type}. A bad, unused or
 * silent claim is returned in `renameProblems`, which the checker fails on.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';

const PRISMA_METHODS = new Set([
  'findMany', 'findFirst', 'findUnique', 'findFirstOrThrow', 'findUniqueOrThrow',
  'create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'upsert',
  'delete', 'deleteMany', 'aggregate', 'groupBy', 'count',
]);
const RESPONSE_DECORATORS = new Set([
  'ProjectedResponse', 'ProjectResponseOnto', 'ApiOkResponse', 'ApiCreatedResponse',
]);
const PROJECTING = new Set(['ProjectedResponse', 'ProjectResponseOnto']);
const MAX_DEPTH = 3;

const lowerFirst = (name) => name.charAt(0).toLowerCase() + name.slice(1);
const posix = (p) => p.split('\\').join('/');

function walkSources(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist') walkSources(full, out);
    } else if (
      entry.name.endsWith('.ts') &&
      !/\.(spec|test|cov)\.ts$|\.d\.ts$|\.spec\./.test(entry.name) &&
      !/\.(spec|test)\.[A-Za-z0-9.-]*\.ts$/.test(entry.name)
    ) out.push(full);
  }
  return out.sort();
}

/** Every Decimal field and every DateTime field of the DMMF, with its native type. */
export function schemaFields(dmmfModels, schemaText) {
  const lines = schemaText.split(/\r?\n/);
  const nativeByModel = new Map();
  let current = null;
  let dateTokens = 0;
  for (const raw of lines) {
    const line = raw.replace(/\/\/.*$/, '').trim();
    const open = /^model\s+(\w+)\s*\{$/.exec(line);
    if (open) { current = new Map(); nativeByModel.set(open[1], current); continue; }
    if (line === '}') { current = null; continue; }
    if (!current || line === '' || line.startsWith('@@')) continue;
    const tokens = line.split(/\s+/);
    const native = line.match(/@db\.\w+(?:\([^)]*\))?/)?.[0];
    if (native) current.set(tokens[0], native);
    if (tokens.some((t) => t === '@db.Date')) dateTokens += 1;
  }
  const out = [];
  let dateFound = 0;
  for (const model of dmmfModels) {
    const natives = nativeByModel.get(model.name);
    if (!natives) throw new Error(`model ${model.name} has no block in schema.prisma`);
    for (const field of model.fields) {
      if (field.kind !== 'scalar') continue;
      const native = natives.get(field.name) ?? '';
      let kind = null;
      if (field.type === 'Decimal') kind = 'Decimal';
      else if (field.type === 'DateTime' && native === '@db.Date') { kind = 'Date'; dateFound += 1; }
      if (kind) {
        out.push({
          model: model.name,
          table: model.dbName ?? model.name,
          field: field.name,
          kind,
          list: field.isList === true,
          nullable: field.isRequired !== true,
          ...(kind === 'Decimal' && /^@db\.Decimal\(\d+,\s*\d+\)$/.test(native)
            ? { decimalScale: Number(native.match(/,\s*(\d+)\)/)[1]) } : {}),
        });
      }
    }
  }
  if (dateFound !== dateTokens) {
    throw new Error(`@db.Date cross-check failed: DMMF resolved ${dateFound}, schema has ${dateTokens}`);
  }
  return out;
}

function indexClasses(root, files) {
  const classes = new Map();
  const prismaCalls = new Map();
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const rel = posix(relative(root, file));
    const visit = (node) => {
      if (ts.isClassDeclaration(node) && node.name) {
        const info = { name: node.name.text, file: rel, sf, methods: new Map(), members: new Map(), node };
        for (const m of node.members) {
          if (ts.isMethodDeclaration(m) && m.name && ts.isIdentifier(m.name)) info.methods.set(m.name.text, m);
          if (ts.isConstructorDeclaration(m)) {
            for (const p of m.parameters) {
              if (ts.isIdentifier(p.name) && p.type && ts.isTypeReferenceNode(p.type)
                && ts.isIdentifier(p.type.typeName)) info.members.set(p.name.text, p.type.typeName.text);
            }
          }
        }
        const list = classes.get(info.name) ?? [];
        list.push(info);
        classes.set(info.name, list);
      }
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
        && PRISMA_METHODS.has(node.expression.name.text)
        && ts.isPropertyAccessExpression(node.expression.expression)) {
        const delegate = node.expression.expression.name.text;
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        const list = prismaCalls.get(delegate) ?? [];
        list.push(`${rel}:${line + 1}`);
        prismaCalls.set(delegate, list);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { classes, prismaCalls };
}

function modelsReached(classes, delegates, cls, methodName, depth, seen, found) {
  const key = `${cls.file}#${cls.name}.${methodName}`;
  if (seen.has(key) || depth > MAX_DEPTH) return;
  seen.add(key);
  const method = cls.methods.get(methodName);
  if (!method || !method.body) return;
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const callee = node.expression;
      const target = callee.expression;
      if (PRISMA_METHODS.has(callee.name.text) && ts.isPropertyAccessExpression(target)
        && delegates.has(target.name.text)) found.add(delegates.get(target.name.text));
      if (target.kind === ts.SyntaxKind.ThisKeyword) {
        modelsReached(classes, delegates, cls, callee.name.text, depth + 1, seen, found);
      } else if (ts.isPropertyAccessExpression(target)
        && target.expression.kind === ts.SyntaxKind.ThisKeyword) {
        const typeName = cls.members.get(target.name.text);
        const candidates = typeName ? classes.get(typeName) ?? [] : [];
        if (candidates.length === 1) {
          modelsReached(classes, delegates, candidates[0], callee.name.text, depth + 1, seen, found);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(method.body);
}

function dtoNames(decorator) {
  const names = [];
  const collect = (node) => {
    if (ts.isIdentifier(node)) names.push(node.text);
    else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(collect);
    else if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) collect(node.body);
  };
  const expr = decorator.expression;
  if (!ts.isCallExpression(expr) || expr.arguments.length === 0) return names;
  const first = expr.arguments[0];
  if (ts.isObjectLiteralExpression(first)) {
    for (const prop of first.properties) {
      if (ts.isPropertyAssignment(prop) && prop.name.getText() === 'type') collect(prop.initializer);
    }
  } else collect(first);
  return names;
}

/** Controller handlers with their response DTOs. */
function handlers(classes) {
  const out = [];
  for (const list of classes.values()) {
    for (const cls of list) {
      if (!cls.file.endsWith('.controller.ts') && !cls.file.endsWith('.controllers.ts')) continue;
      for (const [name, method] of cls.methods) {
        const dtos = new Map();
        for (const dec of ts.getDecorators(method) ?? []) {
          const expr = dec.expression;
          if (!ts.isCallExpression(expr) || !ts.isIdentifier(expr.expression)) continue;
          const deco = expr.expression.text;
          if (!RESPONSE_DECORATORS.has(deco)) continue;
          for (const dto of dtoNames(dec)) {
            dtos.set(dto, (dtos.get(dto) ?? false) || PROJECTING.has(deco));
          }
        }
        if (dtos.size === 0) continue;
        const { line } = cls.sf.getLineAndCharacterOfPosition(method.getStart(cls.sf));
        out.push({ cls, name, dtos, at: `${cls.file}:${line + 1}` });
      }
    }
  }
  return out;
}

/** Nested projected DTOs are recursively enforced by the response interceptor. */
function projectedDtos(dtos, schemas, classes) {
  const result = new Map(dtos);
  const seen = new Set();
  const visit = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    const candidates = classes.get(name) ?? [];
    if (candidates.length !== 1) return;
    for (const member of candidates[0].node.members) {
      if (!ts.isPropertyDeclaration(member) || !member.name
        || !(ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))) continue;
      const published = schemas[name]?.properties?.[member.name.text];
      const ref = published?.$ref ?? published?.items?.$ref;
      for (const decorator of ts.getDecorators(member) ?? []) {
        const expression = decorator.expression;
        if (!ts.isCallExpression(expression) || !ts.isIdentifier(expression.expression)
          || !['ApiProperty', 'ApiPropertyOptional'].includes(expression.expression.text)) continue;
        for (const nested of dtoNames(decorator)) {
          // Both runtime projection metadata and the published child contract must agree.
          if (ref !== `#/components/schemas/${nested}` || !schemas[nested]) continue;
          result.set(nested, true);
          visit(nested);
        }
      }
    }
  };
  for (const [dto, projected] of dtos) if (projected) visit(dto);
  return result;
}

export const RENAMES_PATH = 'scripts/wire-contract-renames.json';
const RENAME_KEYS = ['model', 'column', 'published_as', 'dto', 'reason', 'ledger', 'review_file'];

function readRenames(root) {
  const path = join(root, RENAMES_PATH);
  if (!existsSync(path)) return [];
  const entries = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(entries)) throw new Error(`${RENAMES_PATH} must be an array of entries`);
  return entries;
}

/** The entries that may be applied, and a message for each that may not. */
function reviewRenames(entries, fields, dmmfModels) {
  const usable = [];
  const problems = [];
  const seen = new Set();
  for (const entry of entries) {
    const name = `${entry?.model}.${entry?.column}`;
    const text = (v) => typeof v === 'string' && v.trim() !== '';
    const missing = RENAME_KEYS.filter((k) => !text(entry?.[k]));
    if (!(Array.isArray(entry?.handlers) && entry.handlers.length > 0 && entry.handlers.every(text))) {
      missing.push('handlers');
    }
    const claim = (v) => text(v) || (text(v?.column) && text(v?.type));
    if (!(Array.isArray(entry?.also_published_by) && entry.also_published_by.every(claim))) {
      missing.push('also_published_by');
    }
    const model = dmmfModels.find((m) => m.name === entry?.model);
    if (missing.length > 0) {
      problems.push(`rename entry ${name} lacks ${missing.join(', ')}`);
    } else if (seen.has(name)) {
      problems.push(`two entries name ${name} in ${RENAMES_PATH}`);
    } else if (!model) {
      problems.push(`rename entry ${name}: model ${entry.model} does not exist (stale entry)`);
    } else if (!fields.some((f) => f.model === entry.model && f.field === entry.column)) {
      problems.push(`rename entry ${name}: Decimal/@db.Date column ${name} does not exist (stale entry)`);
    } else if (model.fields.some((f) => f.name === entry.published_as)) {
      problems.push(`rename entry ${name}: ${entry.published_as} is a column of its own model; that column is the plain one`);
    } else {
      usable.push(entry);
    }
    seen.add(name);
  }
  return { usable, problems };
}

/**
 * Applies each usable entry at the handlers it names, then fails every claim on
 * its property that the entry does not state.
 */
function applyRenames(usable, reached, byModel, ownName, map, mapped, dmmfModels) {
  // Every column of any type, keyed by model then name; relations are not columns.
  const columns = new Map(dmmfModels.map((m) => [m.name,
    new Map(m.fields.filter((f) => f.kind !== 'object').map((f) => [f.name, f.type]))]));
  const problems = [];
  const claims = [];
  for (const entry of usable) {
    const { model, column, published_as: published, dto } = entry;
    const name = `${model}.${column}`;
    if (ownName.has(name)) {
      problems.push(`rename entry ${name}: the column is also mapped by its own name (unneeded entry)`);
      continue;
    }
    // co-claimant -> null when inventoried (Decimal/@db.Date), else its Prisma type
    const others = new Map();
    for (const handler of entry.handlers) {
      const at = reached.filter((r) => `${r.h.cls.name}.${r.h.name}` === handler);
      if (at.length !== 1) {
        problems.push(`rename entry ${name}: ${handler} is not a single controller handler with a response DTO`);
        continue;
      }
      const [{ h, found, dtos }] = at;
      const on = dtos.get(dto);
      if (!on?.props.has(published)) {
        problems.push(`rename entry ${name}: ${handler} does not publish "${published}" on ${dto}`);
      } else if (!found.has(model)) {
        problems.push(`rename entry ${name}: the service class of ${handler} does not reach prisma.${lowerFirst(model)}`);
      } else {
        map(h, dto, on.projected, byModel.get(model).find((f) => f.field === column), published);
      }
      for (const m of found) {
        const type = columns.get(m)?.get(published);
        if (type === undefined) continue;
        const inventoried = (byModel.get(m) ?? []).some((f) => f.field === published);
        others.set(`${m}.${published}`, inventoried ? null : type);
      }
      for (const other of usable) {
        if (other !== entry && other.published_as === published && found.has(other.model)) {
          others.set(`${other.model}.${other.column}`, null);
        }
      }
    }
    claims.push({ name, entry, others });
  }
  const counted = new Set([...mapped.values()].map((m) => `${m.model}.${m.field}`));
  for (const { name, entry, others } of claims) {
    const declared = new Map(entry.also_published_by.map((v) =>
      (typeof v === 'string' ? [v, null] : [v.column, v.type])));
    for (const other of others.keys()) {
      if (!declared.has(other)) {
        problems.push(`rename entry ${name}: "${entry.published_as}" is also published by ${other}, which the entry does not declare`);
      }
    }
    for (const [other, recorded] of declared) {
      const type = others.get(other);
      if (!others.has(other)) {
        problems.push(`rename entry ${name}: it declares ${other}, which does not publish "${entry.published_as}" at its handlers`);
      } else if (type === null && recorded !== null) {
        problems.push(`rename entry ${name}: ${other} is a Decimal/@db.Date column and must be declared by name`);
      } else if (type === null && !counted.has(other)) {
        problems.push(`rename entry ${name}: declared co-claimant ${other} is not counted as mapped`);
      } else if (type !== null && recorded === null) {
        problems.push(`rename entry ${name}: ${other} is outside the inventory and must be declared with its type ${type}`);
      } else if (type !== recorded) {
        problems.push(`rename entry ${name}: ${other} is ${type}, the entry records ${recorded}`);
      }
    }
  }
  return problems;
}

export function buildInventory({ repoRoot, dmmfModels, schemaText, openapi, renames }) {
  const root = resolve(repoRoot);
  const fields = schemaFields(dmmfModels, schemaText);
  const delegates = new Map(dmmfModels.map((m) => [lowerFirst(m.name), m.name]));
  const files = walkSources(join(root, 'backend/src'));
  const { classes, prismaCalls } = indexClasses(root, files);
  const schemas = openapi.components?.schemas ?? {};
  const byModel = new Map();
  for (const f of fields) {
    const list = byModel.get(f.model) ?? [];
    list.push(f);
    byModel.set(f.model, list);
  }
  const { usable, problems } = reviewRenames(renames ?? readRenames(root), fields, dmmfModels);
  const mapped = new Map();
  const ownName = new Set();
  const reached = [];
  let handlerCount = 0;
  const map = (h, dto, projected, f, property) => {
    const key = `${f.model}.${f.field}|${dto}.${property}`;
    if (mapped.has(key)) return;
    const dtoClasses = classes.get(dto) ?? [];
    mapped.set(key, {
      model: f.model, field: f.field, kind: f.kind, dto, property,
      dtoFile: dtoClasses.length === 1 ? dtoClasses[0].file : 'AMBIGUOUS',
      projected, handler: h.at,
      ...(f.decimalScale !== undefined ? { decimalScale: f.decimalScale } : {}),
    });
  };
  for (const h of handlers(classes)) {
    handlerCount += 1;
    const found = new Set();
    modelsReached(classes, delegates, h.cls, h.name, 0, new Set(), found);
    const dtos = new Map();
    reached.push({ h, found, dtos });
    for (const [dto, projected] of projectedDtos(h.dtos, schemas, classes)) {
      const props = schemas[dto]?.properties;
      if (!props) continue;
      dtos.set(dto, { projected, props: new Set(Object.keys(props)) });
      for (const prop of Object.keys(props)) {
        const owners = [...found].flatMap((m) => (byModel.get(m) ?? []).filter((f) => f.field === prop));
        if (owners.length !== 1) continue;
        ownName.add(`${owners[0].model}.${owners[0].field}`);
        map(h, dto, projected, owners[0], prop);
      }
    }
  }
  problems.push(...applyRenames(usable, reached, byModel, ownName, map, mapped, dmmfModels));
  const mappedFields = new Set([...mapped.values()].map((m) => `${m.model}.${m.field}`));
  const unmapped = fields
    .filter((f) => !mappedFields.has(`${f.model}.${f.field}`))
    .map((f) => {
      const sites = [...(prismaCalls.get(lowerFirst(f.model)) ?? [])].sort();
      return {
        model: f.model, table: f.table, field: f.field, kind: f.kind,
        serializer: sites.length > 0 ? sites[0] : 'NONE',
      };
    });
  const sortBy = (a, b) => (a.model + a.field + (a.dto ?? '') + (a.property ?? ''))
    .localeCompare(b.model + b.field + (b.dto ?? '') + (b.property ?? ''));
  return {
    ...(problems.length > 0 ? { renameProblems: problems } : {}),
    totals: {
      fields: fields.length,
      decimal: fields.filter((f) => f.kind === 'Decimal').length,
      date: fields.filter((f) => f.kind === 'Date').length,
      mappedFields: mappedFields.size,
      mappings: mapped.size,
      unmapped: unmapped.length,
      handlersWithResponseDto: handlerCount,
    },
    mapped: [...mapped.values()].sort(sortBy),
    unmapped: unmapped.sort(sortBy),
  };
}

/** Load the generated Prisma client's DMMF models. */
export function loadDmmfModels(repoRoot) {
  const require = createRequire(join(resolve(repoRoot), 'backend/package.json'));
  const { Prisma } = require('@prisma/client');
  return Prisma.dmmf.datamodel.models;
}
