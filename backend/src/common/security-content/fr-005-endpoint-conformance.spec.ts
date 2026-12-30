// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts each endpoint, DTO and validation pipe conforms to the FR-005 rules.
/**
 * Feature 79 FR-005 (with FR-001 / FR-015) - per-endpoint conformance.
 *
 * FR-005: the requirement set is not an assertion that every checked-in
 * handler already conforms; conformance is established PER ENDPOINT by this
 * inventory. For every controller handler found in the route inventory this
 * spec proves:
 *   1. its body / query binding is a validated DTO class (a class with
 *      class-validator decorators, an empty class - every field is then
 *      forbidden - or a mapped type of one), never a raw any/Record/inline type,
 *      an interface, a bare array or a field-by-field `@Query('x') x: string`;
 *   2. strict pipe coverage: the one global ValidationPipe runs with
 *      whitelist + forbidNonWhitelisted + transform, and no other
 *      ValidationPipe in the source loosens it;
 *   3. a declared body cap (default 1 MB, larger caps justified, never above
 *      the 10 MB transport ceiling).
 * Known non-conforming endpoints are a ratchet baseline that may only shrink
 * (route-inventory.baseline.json `partialBindings` / `unvalidatedBindings`).
 * The fixture block is the mutation proof: each conforming fixture is broken
 * and the inventory must name the broken endpoint, then restored.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as ts from 'typescript';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../validation/brightpath-validation.pipe';
import {
  compareWithBaseline,
  inventoryControllers,
  listSourceFiles,
  routeBindingFindings,
  type RouteInventoryEntry,
} from './route-inventory.helper';
import {
  DEFAULT_JSON_BODY_CAP_BYTES,
  ROUTE_BODY_CAP_OVERRIDES,
  TRANSPORT_BODY_CEILING_BYTES,
  resolveBodyCap,
  type RouteBodyCap,
} from './body-cap.middleware';

// ----------------------------------------------------------------- scanner --

const HTTP_DECORATORS = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete']);
const VALIDATOR =
  /^(Is[A-Z]|Max|Min|Length|Matches|Array|ValidateNested|ValidateIf|Equals|NotEquals|Contains|Allow)/;
const BOUNDED_PARAM_PIPE = /\bParse(UUID|Int|Bool|Enum|Float)Pipe\b/;
/** Loosening switches that must never appear on a ValidationPipe. */
const LOOSE_PIPE_OPTIONS: Record<string, string> = {
  whitelist: 'false',
  forbidNonWhitelisted: 'false',
  transform: 'false',
  skipMissingProperties: 'true',
  skipUndefinedProperties: 'true',
  skipNullProperties: 'true',
  forbidUnknownValues: 'false',
};
const REQUIRED_PIPE_OPTIONS = [
  'whitelist',
  'forbidNonWhitelisted',
  'transform',
];

interface Finding {
  rule:
    | 'partial_binding'
    | 'unvalidated_binding'
    | 'loose_validation_pipe'
    | 'missing_global_pipe'
    | 'body_cap_out_of_range'
    | 'unjustified_body_cap';
  fingerprint: string;
}

function decoratorsOf(node: ts.Node): ts.Decorator[] {
  return (
    (ts.canHaveDecorators(node)
      ? ts.getDecorators(node)
      : undefined
    )?.slice() ?? []
  );
}

function decoratorName(d: ts.Decorator): string {
  const e = d.expression;
  return ts.isCallExpression(e) ? e.expression.getText() : e.getText();
}

function decoratorArgs(d: ts.Decorator): readonly ts.Expression[] {
  return ts.isCallExpression(d.expression) ? d.expression.arguments : [];
}

function parseText(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

function parseFile(file: string): ts.SourceFile {
  return parseText(file, fs.readFileSync(file, 'utf8'));
}

function identifiersIn(node: ts.Node): string[] {
  const out: string[] = [];
  const walk = (n: ts.Node) => {
    if (ts.isIdentifier(n)) out.push(n.text);
    n.forEachChild(walk);
  };
  walk(node);
  return out;
}

/**
 * Names of classes the global ValidationPipe actually validates: a class with
 * at least one class-validator property decorator, a class with no properties
 * (forbidNonWhitelisted then rejects every field), or a class whose heritage
 * (extends X / PartialType(X) / IntersectionType(X, Y)) names such a class.
 */
function validatedClassNames(files: readonly string[]): Set<string> {
  const info = new Map<string, { direct: boolean; heritage: string[] }[]>();
  for (const file of files) {
    parseFile(file).forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name) return;
      const props = node.members.filter(ts.isPropertyDeclaration);
      const validated = props.some((p) =>
        decoratorsOf(p).some((d) => VALIDATOR.test(decoratorName(d))),
      );
      const heritage = (node.heritageClauses ?? []).flatMap((h) =>
        identifiersIn(h),
      );
      const entry = {
        direct: validated || (props.length === 0 && heritage.length === 0),
        heritage,
      };
      info.set(node.name.text, [...(info.get(node.name.text) ?? []), entry]);
    });
  }
  const ok = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const [name, decls] of info) {
      if (ok.has(name)) continue;
      if (decls.some((d) => d.direct || d.heritage.some((h) => ok.has(h)))) {
        ok.add(name);
        grew = true;
      }
    }
  }
  return ok;
}

/** `items` plus whitelist + forbidNonWhitelisted: the ParseArrayPipe options that validate each element. */
function isStrictArrayPipeOptions(text: string): boolean {
  return (
    /items\s*:/.test(text) &&
    /whitelist\s*:\s*true/.test(text) &&
    /forbidNonWhitelisted\s*:\s*true/.test(text)
  );
}

/** Named pipes (`class X extends ParseArrayPipe { super({ items, whitelist, forbidNonWhitelisted }) }`). */
function strictArrayPipeNames(files: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const file of files) {
    parseFile(file).forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name) return;
      const extendsArrayPipe = (node.heritageClauses ?? []).some((h) =>
        identifiersIn(h).includes('ParseArrayPipe'),
      );
      if (extendsArrayPipe && isStrictArrayPipeOptions(node.getText()))
        out.add(node.name.text);
    });
  }
  return out;
}

function bindingTypeName(
  typeText: string,
  namespaces: ReadonlySet<string> = new Set(),
): string {
  const type = typeText.replace(/\s+/g, '').replace(/\|(undefined|null)/g, '');
  // `dtos.FooDto` names class FooDto only when `dtos` is this file's
  // `import * as dtos from ...`; any other qualifier stays unresolved.
  const qualified = /^([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)(\[\])?$/.exec(
    type,
  );
  return qualified && namespaces.has(qualified[1])
    ? `${qualified[2]}${qualified[3] ?? ''}`
    : type;
}

/**
 * Local names bound by a VALUE `import * as name from '...'` in one file. A
 * type-only `import type * as name` is left out on purpose: it erases the
 * runtime binding, so the parameter's metatype is Object and nothing validates.
 */
function namespaceImports(source: ts.SourceFile): Set<string> {
  const out = new Set<string>();
  source.forEachChild((node) => {
    const clause = ts.isImportDeclaration(node) ? node.importClause : undefined;
    const bindings = clause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings) && !clause?.isTypeOnly)
      out.add(bindings.name.text);
  });
  return out;
}

/** FR-001 / FR-005 per-handler binding findings. */
function bindingFindings(
  controllerFiles: readonly string[],
  root: string,
  validated: ReadonlySet<string>,
  arrayPipes: ReadonlySet<string> = new Set(),
): Finding[] {
  const findings: Finding[] = [];
  for (const file of controllerFiles) {
    const rel = path.relative(root, file);
    const source = parseFile(file);
    const namespaces = namespaceImports(source);
    source.forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name) return;
      if (!decoratorsOf(node).some((d) => decoratorName(d) === 'Controller'))
        return;
      for (const member of node.members) {
        if (!ts.isMethodDeclaration(member)) continue;
        if (
          !decoratorsOf(member).some((d) =>
            HTTP_DECORATORS.has(decoratorName(d)),
          )
        )
          continue;
        const symbol = `${node.name.text}.${member.name.getText()}`;
        for (const p of member.parameters) {
          for (const d of decoratorsOf(p)) {
            const kind = decoratorName(d);
            if (kind !== 'Body' && kind !== 'Query') continue;
            const args = decoratorArgs(d);
            const first = args[0];
            const argsText = args.map((a) => a.getText()).join(',');
            if (first && ts.isStringLiteralLike(first)) {
              if (BOUNDED_PARAM_PIPE.test(argsText)) continue;
              findings.push({
                rule: 'partial_binding',
                fingerprint: `partial_binding|${rel}|${symbol}.${kind}:${first.text}`,
              });
              continue;
            }
            const type = bindingTypeName(
              p.type ? p.type.getText() : '',
              namespaces,
            );
            const element = type.endsWith('[]') ? type.slice(0, -2) : null;
            const strictArrayPipe =
              element !== null &&
              validated.has(element) &&
              args.some((a) =>
                ts.isNewExpression(a)
                  ? a.expression.getText() === 'ParseArrayPipe' &&
                    isStrictArrayPipeOptions(a.getText())
                  : arrayPipes.has(a.getText()),
              );
            if (strictArrayPipe || (element === null && validated.has(type)))
              continue;
            findings.push({
              rule: 'unvalidated_binding',
              fingerprint: `unvalidated_binding|${rel}|${symbol}.${kind}`,
            });
          }
        }
      }
    });
  }
  return findings;
}

function brightPathPipeStrict(): boolean {
  const opts = BRIGHTPATH_VALIDATION_PIPE_OPTIONS as Record<string, unknown>;
  const loose = Object.entries(LOOSE_PIPE_OPTIONS).some(
    ([k, v]) => String(opts[k]) === v,
  );
  return !loose && REQUIRED_PIPE_OPTIONS.every((k) => opts[k] === true);
}

/** Strict pipe coverage over every source file that constructs a ValidationPipe. */
function pipeFindings(
  sources: readonly { file: string; text: string }[],
  globalSetupFile: string,
): Finding[] {
  const findings: Finding[] = [];
  let globalStrict = false;
  for (const { file, text } of sources) {
    const sf = parseText(file, text);
    const walk = (n: ts.Node) => {
      if (
        ts.isNewExpression(n) &&
        n.expression.getText() === 'ValidationPipe'
      ) {
        const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
        const opts = n.arguments?.[0];
        const props = new Map<string, string>();
        if (opts && ts.isObjectLiteralExpression(opts)) {
          for (const pr of opts.properties) {
            if (ts.isPropertyAssignment(pr))
              props.set(pr.name.getText(), pr.initializer.getText());
          }
        }
        const loose = Object.entries(LOOSE_PIPE_OPTIONS).some(
          ([k, v]) => props.get(k) === v,
        );
        const strict = REQUIRED_PIPE_OPTIONS.every(
          (k) => props.get(k) === 'true',
        );
        if (loose || !strict) {
          findings.push({
            rule: 'loose_validation_pipe',
            fingerprint: `loose_validation_pipe|${file}|${line}`,
          });
        }
        const call = n.parent;
        if (
          strict &&
          !loose &&
          file === globalSetupFile &&
          ts.isCallExpression(call) &&
          call.expression.getText().endsWith('useGlobalPipes')
        ) {
          globalStrict = true;
        }
      }
      // Feature 53 FR-002: the one global pipe is BrightPathValidationPipe,
      // whose options are the exported BRIGHTPATH_VALIDATION_PIPE_OPTIONS; it
      // counts only when those live options are strict and not loose.
      if (
        ts.isNewExpression(n) &&
        n.expression.getText() === 'BrightPathValidationPipe' &&
        file === globalSetupFile &&
        brightPathPipeStrict() &&
        ts.isCallExpression(n.parent) &&
        n.parent.expression.getText().endsWith('useGlobalPipes')
      ) {
        globalStrict = true;
      }
      n.forEachChild(walk);
    };
    walk(sf);
  }
  if (!globalStrict) {
    findings.push({
      rule: 'missing_global_pipe',
      fingerprint: `missing_global_pipe|${globalSetupFile}|`,
    });
  }
  return findings;
}

/** FR-015 body cap findings for the inventory and the override table. */
function bodyCapFindings(
  entries: readonly RouteInventoryEntry[],
  overrides: readonly RouteBodyCap[],
): Finding[] {
  const findings: Finding[] = [];
  for (const e of entries) {
    const needsCap =
      e.method === 'POST' ||
      e.method === 'PUT' ||
      e.method === 'PATCH' ||
      e.bodyType !== null;
    if (!needsCap) continue;
    const cap = e.bodyCapBytes;
    if (cap === null || cap < 1 || cap > TRANSPORT_BODY_CEILING_BYTES) {
      findings.push({
        rule: 'body_cap_out_of_range',
        fingerprint: `body_cap_out_of_range|${e.file}|${e.controller}.${e.handler}`,
      });
    }
  }
  for (const o of overrides) {
    const anchored =
      o.path.source.startsWith('^') && o.path.source.endsWith('$');
    if (
      !o.justification.trim() ||
      !anchored ||
      o.capBytes > TRANSPORT_BODY_CEILING_BYTES
    ) {
      findings.push({
        rule: 'unjustified_body_cap',
        fingerprint: `unjustified_body_cap|${o.method}|${o.path.source}`,
      });
    }
  }
  return findings;
}

// --------------------------------------------------------- end of scanner --

const SRC = path.resolve(__dirname, '..', '..');
const BASELINE = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, 'route-inventory.baseline.json'),
    'utf8',
  ),
) as {
  routeBindings: string[];
  partialBindings?: string[];
  unvalidatedBindings?: string[];
};
const allSources = listSourceFiles(SRC, /\.ts$/);
const controllers = allSources.filter((f) => f.endsWith('.controller.ts'));
const entries = inventoryControllers(controllers, SRC);
const validated = validatedClassNames(allSources);
const arrayPipes = strictArrayPipeNames(allSources);

describe('FR-005 per-endpoint conformance inventory (every handler, not a sample)', () => {
  it('covers every controller handler', () => {
    expect(controllers.length).toBeGreaterThan(400);
    expect(entries.length).toBeGreaterThan(1500);
    const keys = new Set(
      entries.map(
        (e) => `${e.file}|${e.controller}.${e.handler}|${e.method} ${e.path}`,
      ),
    );
    expect(keys.size).toBe(entries.length);
  });

  it('no handler binds a raw any/Record/inline body or query', () => {
    const { added } = compareWithBaseline(
      routeBindingFindings(entries),
      BASELINE.routeBindings,
    );
    expect(added).toEqual([]);
    expect(BASELINE.routeBindings).toEqual([]);
  });

  it('every whole body/query binding is a validated DTO class (ratchet: may only shrink)', () => {
    const findings = bindingFindings(controllers, SRC, validated, arrayPipes);
    const unvalidated = compareWithBaseline(
      findings.filter((f) => f.rule === 'unvalidated_binding'),
      BASELINE.unvalidatedBindings ?? [],
    );
    expect(unvalidated.added).toEqual([]);
    expect(unvalidated.stale).toEqual([]);
  });

  it('no handler reads an unvalidated field-by-field body/query value (ratchet: may only shrink)', () => {
    const findings = bindingFindings(controllers, SRC, validated, arrayPipes);
    const partial = compareWithBaseline(
      findings.filter((f) => f.rule === 'partial_binding'),
      BASELINE.partialBindings ?? [],
    );
    expect(partial.added).toEqual([]);
    expect(partial.stale).toEqual([]);
  });

  it('strict pipe coverage: one global whitelist + forbidNonWhitelisted + transform pipe, never loosened', () => {
    const setup = path.join(SRC, 'app-setup.ts');
    const sources = allSources
      .map((file) => ({
        file: path.relative(SRC, file),
        text: fs.readFileSync(file, 'utf8'),
      }))
      .filter((s) => s.text.includes('ValidationPipe'));
    expect(pipeFindings(sources, path.relative(SRC, setup))).toEqual([]);
  });

  it('every body-carrying handler declares a body cap within the transport ceiling', () => {
    expect(bodyCapFindings(entries, ROUTE_BODY_CAP_OVERRIDES)).toEqual([]);
    for (const e of entries.filter((x) => x.bodyCapBytes !== null)) {
      expect(e.bodyCapBytes).toBe(resolveBodyCap(e.method, e.path));
      expect(e.bodyCapBytes).toBeGreaterThanOrEqual(
        DEFAULT_JSON_BODY_CAP_BYTES,
      );
    }
  });
});

describe('FR-005 conformance scanner (mutation proof on fixtures)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'f79-fr005-'));
  const write = (name: string, text: string) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, text);
    return file;
  };
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  const GOOD_DTO = `export class GoodDto {
    @IsString() @MaxLength(10) name: string;
  }
  export class UpdateGoodDto extends PartialType(GoodDto) {}
  export class EmptyDto {}
  export class LooseDto { name: string; }
  export interface ThingShape { name: string }
  export class StrictGoodArrayPipe extends ParseArrayPipe {
    constructor() { super({ items: GoodDto, whitelist: true, forbidNonWhitelisted: true }); }
  }`;
  const GOOD_CONTROLLER = `@Controller('things')
  export class ThingsController {
    @Post() create(@Body() dto: GoodDto) {}
    @Patch(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGoodDto) {}
    @Post(':id/archive') archive(@Body() dto: EmptyDto) {}
    @Get() list(@Query() q: GoodDto) {}
    @Get('one') one(@Query('id', ParseUUIDPipe) id: string) {}
    @Post('bulk') bulk(@Body(new ParseArrayPipe({ items: GoodDto, whitelist: true, forbidNonWhitelisted: true })) dtos: GoodDto[]) {}
    @Post('bulk2') bulk2(@Body(StrictGoodArrayPipe) dtos: GoodDto[]) {}
  }`;

  function scan(controllerText: string, dtoText = GOOD_DTO): string[] {
    const dto = write('things.dto.ts', dtoText);
    const ctrl = write('things.controller.ts', controllerText);
    return bindingFindings(
      [ctrl],
      dir,
      validatedClassNames([dto, ctrl]),
      strictArrayPipeNames([dto]),
    ).map((f) => f.fingerprint);
  }

  it('a conforming controller has no findings', () => {
    expect(scan(GOOD_CONTROLLER)).toEqual([]);
  });

  it.each([
    [
      'an interface body',
      '@Body() dto: GoodDto)',
      '@Body() dto: ThingShape)',
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
    [
      'a class with no validators',
      '@Body() dto: GoodDto)',
      '@Body() dto: LooseDto)',
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
    [
      'a bare array body',
      '@Body() dto: EmptyDto)',
      '@Body() dto: string[])',
      'unvalidated_binding|things.controller.ts|ThingsController.archive.Body',
    ],
    [
      'a field-by-field query',
      "@Query('id', ParseUUIDPipe) id: string",
      "@Query('id') id: string",
      'partial_binding|things.controller.ts|ThingsController.one.Query:id',
    ],
    [
      'an array without an item pipe',
      '@Body(new ParseArrayPipe({ items: GoodDto, whitelist: true, forbidNonWhitelisted: true })) dtos',
      '@Body() dtos',
      'unvalidated_binding|things.controller.ts|ThingsController.bulk.Body',
    ],
    [
      'an item pipe without forbidNonWhitelisted',
      ', forbidNonWhitelisted: true })) dtos',
      ' })) dtos',
      'unvalidated_binding|things.controller.ts|ThingsController.bulk.Body',
    ],
    [
      'an unknown named array pipe',
      '@Body(StrictGoodArrayPipe)',
      '@Body(LooseArrayPipe)',
      'unvalidated_binding|things.controller.ts|ThingsController.bulk2.Body',
    ],
  ])(
    'mutation: %s is named, restore clears it',
    (_label, from, to, expected) => {
      expect(GOOD_CONTROLLER.includes(from)).toBe(true);
      expect(scan(GOOD_CONTROLLER.replace(from, to))).toEqual([expected]);
      expect(scan(GOOD_CONTROLLER)).toEqual([]);
    },
  );

  const NAMESPACED_CONTROLLER = `import * as dtos from './things.dto';
  @Controller('things')
  export class ThingsController {
    @Post() create(@Body() dto: dtos.GoodDto) {}
    @Get() list(@Query() q: dtos.UpdateGoodDto) {}
    @Post('bulk2') bulk2(@Body(StrictGoodArrayPipe) items: dtos.GoodDto[]) {}
  }`;

  it('a namespace-imported DTO (`import * as dtos`) is resolved like a named one', () => {
    expect(scan(NAMESPACED_CONTROLLER)).toEqual([]);
  });

  it.each([
    [
      'a namespace-qualified class with no validators',
      '@Body() dto: dtos.GoodDto)',
      '@Body() dto: dtos.LooseDto)',
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
    [
      'a qualifier that is not a namespace import',
      '@Body() dto: dtos.GoodDto)',
      '@Body() dto: other.GoodDto)',
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
    [
      'a dropped namespace import',
      "import * as dtos from './things.dto';",
      "import { GoodDto } from './things.dto';",
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
    [
      'a type-only namespace import (it erases the runtime metatype)',
      "import * as dtos from './things.dto';",
      "import type * as dtos from './things.dto';",
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
    ],
  ])(
    'mutation: %s is named, restore clears it',
    (_label, from, to, expected) => {
      expect(NAMESPACED_CONTROLLER.includes(from)).toBe(true);
      expect(
        scan(NAMESPACED_CONTROLLER.replace(from, to)).filter((f) =>
          f.endsWith('.create.Body'),
        ),
      ).toEqual([expected]);
      expect(scan(NAMESPACED_CONTROLLER)).toEqual([]);
    },
  );

  it('mutation: removing the validators from a DTO un-validates every endpoint that binds it', () => {
    const stripped = GOOD_DTO.replace(
      '@IsString() @MaxLength(10) name: string;',
      'name: string;',
    );
    expect(scan(GOOD_CONTROLLER, stripped)).toEqual([
      'unvalidated_binding|things.controller.ts|ThingsController.create.Body',
      'unvalidated_binding|things.controller.ts|ThingsController.update.Body',
      'unvalidated_binding|things.controller.ts|ThingsController.list.Query',
      'unvalidated_binding|things.controller.ts|ThingsController.bulk.Body',
      'unvalidated_binding|things.controller.ts|ThingsController.bulk2.Body',
    ]);
  });

  it('mutation: a raw any body is caught by the route inventory', () => {
    const ctrl = write(
      'raw.controller.ts',
      GOOD_CONTROLLER.replace('@Body() dto: GoodDto)', '@Body() dto: any)'),
    );
    expect(
      routeBindingFindings(inventoryControllers([ctrl], dir)).map(
        (f) => f.rule,
      ),
    ).toEqual(['raw_body_type']);
  });

  const STRICT_SETUP = `app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));`;

  it('strict global pipe passes; each loosening is named', () => {
    expect(
      pipeFindings(
        [{ file: 'app-setup.ts', text: STRICT_SETUP }],
        'app-setup.ts',
      ),
    ).toEqual([]);
    const brightPathSetup =
      'app.useGlobalPipes(new BrightPathValidationPipe());';
    expect(
      pipeFindings(
        [{ file: 'app-setup.ts', text: brightPathSetup }],
        'app-setup.ts',
      ),
    ).toEqual([]);
    expect(
      pipeFindings(
        [{ file: 'other.ts', text: brightPathSetup }],
        'app-setup.ts',
      ).map((f) => f.rule),
    ).toEqual(['missing_global_pipe']);
    for (const [from, to] of [
      ['whitelist: true', 'whitelist: false'],
      ['forbidNonWhitelisted: true', 'forbidNonWhitelisted: false'],
      ['transform: true', 'transform: false'],
      ['transform: true', 'transform: true, skipMissingProperties: true'],
    ]) {
      const rules = pipeFindings(
        [{ file: 'app-setup.ts', text: STRICT_SETUP.replace(from, to) }],
        'app-setup.ts',
      ).map((f) => f.rule);
      expect(rules).toEqual(['loose_validation_pipe', 'missing_global_pipe']);
    }
    const routeOverride = `@UsePipes(new ValidationPipe({ whitelist: false }))`;
    expect(
      pipeFindings(
        [
          { file: 'app-setup.ts', text: STRICT_SETUP },
          { file: 'x.controller.ts', text: routeOverride },
        ],
        'app-setup.ts',
      ).map((f) => f.fingerprint),
    ).toEqual(['loose_validation_pipe|x.controller.ts|1']);
    expect(
      pipeFindings(
        [{ file: 'other.ts', text: STRICT_SETUP }],
        'app-setup.ts',
      ).map((f) => f.rule),
    ).toEqual(['missing_global_pipe']);
  });

  it('body caps: in range passes; a missing cap, an over-ceiling or unjustified override is named', () => {
    const entry: RouteInventoryEntry = {
      file: 'x.controller.ts',
      controller: 'X',
      handler: 'create',
      method: 'POST',
      path: '/api/v1/x',
      bodyType: 'GoodDto',
      queryType: null,
      bodyCapBytes: DEFAULT_JSON_BODY_CAP_BYTES,
    };
    expect(bodyCapFindings([entry], [])).toEqual([]);
    expect(
      bodyCapFindings([{ ...entry, bodyCapBytes: null }], []).map(
        (f) => f.rule,
      ),
    ).toEqual(['body_cap_out_of_range']);
    expect(
      bodyCapFindings(
        [entry],
        [
          {
            method: 'POST',
            path: /^\/api\/v1\/x$/,
            capBytes: 2 * 1024 * 1024,
            justification: 'bulk import',
          },
        ],
      ),
    ).toEqual([]);
    for (const bad of [
      {
        method: 'POST' as const,
        path: /^\/api\/v1\/x$/,
        capBytes: 2 * 1024 * 1024,
        justification: ' ',
      },
      {
        method: 'POST' as const,
        path: /\/api\/v1\/x/,
        capBytes: 2 * 1024 * 1024,
        justification: 'bulk',
      },
      {
        method: 'POST' as const,
        path: /^\/api\/v1\/x$/,
        capBytes: TRANSPORT_BODY_CEILING_BYTES + 1,
        justification: 'bulk',
      },
    ]) {
      expect(bodyCapFindings([entry], [bad]).map((f) => f.rule)).toEqual([
        'unjustified_body_cap',
      ]);
    }
  });
});
