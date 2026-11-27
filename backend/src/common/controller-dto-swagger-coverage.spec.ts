import 'reflect-metadata';
import { readdirSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import {
  Body,
  Controller,
  ParseArrayPipe,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBody,
  ApiExcludeController,
  ApiExcludeEndpoint,
  ApiProperty,
  ApiQuery,
  DECORATORS,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, ValidateNested } from 'class-validator';
import { METHOD_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import { getMetadataStorage } from 'class-validator';

/**
 * PREFLIGHT G4.1 / INV-CONTRACT-011: runtime walk of every registered handler.
 * Every @Body()/@Query() binding must reach the global ValidationPipe as a
 * class-validator DTO whose validated properties are exactly its Swagger
 * properties (recursively through @ValidateNested + @Type). Keyed scalar
 * bindings are not DTOs; they are reported so the ledger can only shrink.
 */
type Ctor = abstract new (...args: never[]) => object;
type RouteArg = { index: number; data?: unknown; pipes?: unknown[] };

interface HandlerAudit {
  handlers: number;
  wholeBindings: number;
  keyedBindings: number;
  violations: string[];
}

const NON_CLASS = new Set<unknown>([
  undefined,
  Object,
  String,
  Number,
  Boolean,
  Array,
  Function,
  Promise,
]);

const DECLARED_EMPTY_PATTERN =
  /\/\*\*(?:(?!\*\/)[\s\S])*INV-CONTRACT-011: accepts no keys(?:(?!\*\/)[\s\S])*\*\/\s*export class (\w+) \{\}/g;

/** Class names declared empty in source, per scripts/declared-empty-dto.mjs. */
function declaredEmptyNames(sources: Iterable<string>): Set<string> {
  const names = new Set<string>();
  for (const text of sources) {
    for (const match of text.matchAll(DECLARED_EMPTY_PATTERN)) {
      names.add(match[1]);
    }
  }
  return names;
}

function isController(value: unknown): value is Ctor {
  return (
    typeof value === 'function' &&
    Reflect.getMetadata('__controller__', value) === true
  );
}

function validatedNames(dto: Ctor): Set<string> {
  const metas = getMetadataStorage().getTargetValidationMetadatas(
    dto as never,
    '',
    true,
    false,
  );
  return new Set(metas.map((meta) => meta.propertyName));
}

function nestedNames(dto: Ctor): string[] {
  return getMetadataStorage()
    .getTargetValidationMetadatas(dto as never, '', true, false)
    .filter((meta) => meta.type === 'nestedValidation')
    .map((meta) => meta.propertyName);
}

function swaggerNames(dto: Ctor): Set<string> {
  const raw = (Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES_ARRAY,
    dto.prototype,
  ) ?? []) as string[];
  return new Set(raw.map((name) => name.replace(/^:/, '')));
}

function nestedType(dto: Ctor, property: string): unknown {
  const meta = defaultMetadataStorage.findTypeMetadata(dto as never, property);
  if (!meta) return undefined;
  try {
    return meta.typeFunction();
  } catch {
    return undefined;
  }
}

function isDeclaredEmpty(dto: Ctor, declared: Set<string>): boolean {
  return (
    declared.has(dto.name) &&
    Object.getPrototypeOf(dto) === Function.prototype &&
    validatedNames(dto).size === 0 &&
    swaggerNames(dto).size === 0
  );
}

/** Property-level contract findings for one DTO class graph. */
function auditDto(
  dto: Ctor,
  declared: Set<string>,
  seen = new Set<Ctor>(),
  published = true,
): string[] {
  if (seen.has(dto)) return [];
  seen.add(dto);
  const validated = validatedNames(dto);
  if (validated.size === 0) {
    return isDeclaredEmpty(dto, declared)
      ? []
      : [`DTO_NOT_VALIDATED:${dto.name}`];
  }
  const documented = swaggerNames(dto);
  const out: string[] = [];
  for (const name of validated) {
    if (published && !documented.has(name))
      out.push(`PROPERTY_UNDOCUMENTED:${dto.name}.${name}`);
  }
  for (const name of documented) {
    if (!validated.has(name))
      out.push(`PROPERTY_UNVALIDATED:${dto.name}.${name}`);
  }
  for (const name of nestedNames(dto)) {
    const type = nestedType(dto, name);
    if (NON_CLASS.has(type) || typeof type !== 'function') {
      out.push(`NESTED_TYPE_UNRESOLVED:${dto.name}.${name}`);
    } else {
      out.push(...auditDto(type as Ctor, declared, seen, published));
    }
  }
  return out;
}

function arrayItems(pipes: unknown[] | undefined): unknown {
  for (const pipe of pipes ?? []) {
    const instance =
      typeof pipe === 'function' ? new (pipe as new () => unknown)() : pipe;
    if (instance instanceof ParseArrayPipe) {
      const options: unknown = Reflect.get(instance, 'options');
      return typeof options === 'object' && options !== null
        ? Reflect.get(options, 'items')
        : undefined;
    }
  }
  return undefined;
}

function swaggerParams(fn: object): { name?: unknown; in?: string }[] {
  return (Reflect.getMetadata(DECORATORS.API_PARAMETERS, fn) ?? []) as {
    name?: unknown;
    in?: string;
  }[];
}

function auditBinding(
  kind: 'body' | 'query',
  arg: RouteArg,
  metatype: unknown,
  fn: object,
  declared: Set<string>,
  published: boolean,
): string[] {
  if (arg.data !== undefined) {
    if (kind === 'body') return ['BODY_KEYED_NOT_DTO'];
    const out: string[] = [];
    const documented = swaggerParams(fn).some(
      (param) => param.in === 'query' && param.name === arg.data,
    );
    if (published && !documented) out.push('QUERY_KEYED_UNDOCUMENTED');
    if ((arg.pipes ?? []).length === 0) out.push('QUERY_KEYED_NO_PIPE');
    return out;
  }
  if (metatype === Array && kind === 'body') {
    const items = arrayItems(arg.pipes);
    if (NON_CLASS.has(items) || typeof items !== 'function') {
      return ['ARRAY_WITHOUT_ITEMS_PIPE'];
    }
    const out = auditDto(items as Ctor, declared, new Set(), published);
    if (published && !swaggerParams(fn).some((param) => param.in === 'body')) {
      out.push('ARRAY_BODY_UNDOCUMENTED');
    }
    return out;
  }
  if (NON_CLASS.has(metatype) || typeof metatype !== 'function') {
    const name = (metatype as { name?: string } | undefined)?.name;
    return [`WHOLE_NOT_CLASS:${name ?? 'undefined'}`];
  }
  return auditDto(metatype as Ctor, declared, new Set(), published);
}

/**
 * Handlers hidden by @ApiExcludeController/@ApiExcludeEndpoint never reach
 * backend/openapi.json or any generated client, so Swagger parity does not
 * apply to them; runtime validation still does.
 */
function isPublished(ctrl: Ctor, fn: object): boolean {
  const hidden = Reflect.getMetadata(
    DECORATORS.API_EXCLUDE_CONTROLLER,
    ctrl,
  ) as boolean[] | undefined;
  const endpoint = Reflect.getMetadata(DECORATORS.API_EXCLUDE_ENDPOINT, fn) as
    { disable?: boolean } | undefined;
  return hidden?.[0] !== true && endpoint?.disable !== true;
}

function handlerNames(ctrl: Ctor): string[] {
  const names = new Set<string>();
  let proto: object | null = ctrl.prototype as object;
  while (proto && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      const fn = (proto as Record<string, unknown>)[name];
      if (
        name !== 'constructor' &&
        typeof fn === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, fn) !== undefined
      ) {
        names.add(name);
      }
    }
    proto = Object.getPrototypeOf(proto) as object | null;
  }
  return [...names];
}

/** Audit one controller; every fingerprint begins with `location`. */
function auditController(
  ctrl: Ctor,
  location: string,
  declared: Set<string>,
): HandlerAudit {
  const audit: HandlerAudit = {
    handlers: 0,
    wholeBindings: 0,
    keyedBindings: 0,
    violations: [],
  };
  for (const handler of handlerNames(ctrl)) {
    audit.handlers += 1;
    const fn = (ctrl.prototype as Record<string, object>)[handler];
    const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, handler) ??
      {}) as Record<string, RouteArg>;
    const types = (Reflect.getMetadata(
      'design:paramtypes',
      ctrl.prototype,
      handler,
    ) ?? []) as unknown[];
    for (const [key, arg] of Object.entries(args)) {
      const paramtype = Number(key.split(':')[0]);
      if (
        paramtype !== RouteParamtypes.BODY &&
        paramtype !== RouteParamtypes.QUERY
      ) {
        continue;
      }
      const kind = paramtype === RouteParamtypes.BODY ? 'body' : 'query';
      if (arg.data === undefined) audit.wholeBindings += 1;
      else audit.keyedBindings += 1;
      const binding =
        arg.data === undefined ? kind : `${kind}[${String(arg.data)}]`;
      for (const code of new Set(
        auditBinding(
          kind,
          arg,
          types[arg.index],
          fn,
          declared,
          isPublished(ctrl, fn),
        ),
      )) {
        audit.violations.push(
          `${location} ${ctrl.name}.${handler} ${binding} ${code}`,
        );
      }
    }
  }
  return audit;
}

const SRC_ROOT = resolve(__dirname, '..');
const EXCEPTIONS_FILE = join(
  __dirname,
  'controller-dto-swagger-coverage.exceptions.json',
);
/** Non-vacuity floors: the census at introduction (PREFLIGHT G4.1). */
const MIN_CONTROLLER_FILES = 1079;
const MIN_CONTROLLERS = 1079;
const MIN_HANDLERS = 3222;
const MIN_WHOLE_BINDINGS = 2189;

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(path, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      out.push(path);
    }
  }
  return out;
}

function liveCensus() {
  const files = sourceFiles(SRC_ROOT);
  const declared = declaredEmptyNames(
    files.map((f) => readFileSync(f, 'utf8')),
  );
  const controllerFiles = files.filter((f) => f.endsWith('.controller.ts'));
  const seen = new Set<Ctor>();
  const total: HandlerAudit = {
    handlers: 0,
    wholeBindings: 0,
    keyedBindings: 0,
    violations: [],
  };
  for (const file of controllerFiles) {
    const exported = require(file) as Record<string, unknown>;
    for (const value of Object.values(exported)) {
      if (!isController(value) || seen.has(value)) continue;
      seen.add(value);
      const audit = auditController(value, relative(SRC_ROOT, file), declared);
      total.handlers += audit.handlers;
      total.wholeBindings += audit.wholeBindings;
      total.keyedBindings += audit.keyedBindings;
      total.violations.push(...audit.violations);
    }
  }
  return {
    controllerFiles: controllerFiles.length,
    controllers: seen.size,
    ...total,
  };
}

describe('PREFLIGHT G4.1 — controller DTO/Swagger coverage (live census)', () => {
  const census = liveCensus();
  const ledger = JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8')) as {
    entries: Record<string, string>;
  };

  it('walks every controller and handler (non-vacuous)', () => {
    expect(census.controllerFiles).toBeGreaterThanOrEqual(MIN_CONTROLLER_FILES);
    expect(census.controllers).toBeGreaterThanOrEqual(MIN_CONTROLLERS);
    expect(census.handlers).toBeGreaterThanOrEqual(MIN_HANDLERS);
    expect(census.wholeBindings).toBeGreaterThanOrEqual(MIN_WHOLE_BINDINGS);
  });

  it('admits no binding finding outside the documented exception ledger', () => {
    const unexpected = census.violations.filter((v) => !(v in ledger.entries));
    expect(unexpected).toEqual([]);
  });

  it('keeps the exception ledger exact: every entry is still a live finding', () => {
    const live = new Set(census.violations);
    expect(Object.keys(ledger.entries).filter((k) => !live.has(k))).toEqual([]);
  });

  it('documents every ledger entry as DEBT or a reasoned EXCEPTION', () => {
    const undocumented = Object.entries(ledger.entries).filter(
      ([, reason]) => !/^(DEBT|EXCEPTION)\([A-Z0-9_]+\): \S/.test(reason),
    );
    expect(undocumented).toEqual([]);
  });
});

// ---- Classifier self-tests: each guard rejects its counterexample. ----

class GoodChildDto {
  @ApiProperty() @IsString() label!: string;
}
class GoodDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty({ type: GoodChildDto })
  @ValidateNested()
  @Type(() => GoodChildDto)
  child!: GoodChildDto;
}
class UndocumentedDto {
  @IsString() name!: string;
}
class UnvalidatedDto {
  @ApiProperty() @IsString() name!: string;
  @ApiProperty() extra!: string;
}
class BadChildDto {
  @IsInt() count!: number;
}
class BadNestedDto {
  @ApiProperty() @ValidateNested() @Type(() => BadChildDto) child!: BadChildDto;
}
class UntypedNestedDto {
  @ApiProperty() @ValidateNested() child!: object;
}
/**
 * INV-CONTRACT-011: accepts no keys.
 */
class DeclaredNoKeysDto {}
class AccidentalEmptyDto {}
const FIXTURE_SOURCE = `/**\n * INV-CONTRACT-011: accepts no keys.\n */\nexport class DeclaredNoKeysDto {}\nexport class AccidentalEmptyDto {}`;
class GoodItemsPipe extends ParseArrayPipe {
  constructor() {
    super({ items: GoodDto, whitelist: true, forbidNonWhitelisted: true });
  }
}

@Controller('fixture')
class FixtureController {
  @Post('good') good(@Body() _b: GoodDto, @Query() _q: GoodChildDto) {}
  @Post('record') record(@Body() _b: Record<string, unknown>) {}
  @Post('undoc') undoc(@Body() _b: UndocumentedDto) {}
  @Post('unval') unval(@Body() _b: UnvalidatedDto) {}
  @Post('nested') nested(@Body() _b: BadNestedDto) {}
  @Post('untyped') untyped(@Body() _b: UntypedNestedDto) {}
  @Post('declared') declared(@Query() _q: DeclaredNoKeysDto) {}
  @Post('accidental') accidental(@Query() _q: AccidentalEmptyDto) {}
  @Post('keyed-body') keyedBody(@Body('name') _n: string) {}
  @ApiQuery({ name: 'limit', required: false })
  @Post('keyed-good')
  keyedGood(@Query('limit', ParseIntPipe) _l: number) {}
  @Post('keyed-bad') keyedBad(@Query('limit') _l: string) {}
  @ApiBody({ type: [GoodDto] })
  @Post('array-good')
  arrayGood(@Body(GoodItemsPipe) _b: GoodDto[]) {}
  @Post('array-bad') arrayBad(@Body() _b: GoodDto[]) {}
  @Post('array-undoc') arrayUndoc(@Body(GoodItemsPipe) _b: GoodDto[]) {}
}

@ApiExcludeController()
@Controller('internal-fixture')
class HiddenFixtureController {
  @Post('undoc') undoc(@Body() _b: UndocumentedDto, @Query('k') _k: string) {}
  @Post('erased') erased(@Body() _b: Record<string, unknown>) {}
}

@Controller('endpoint-fixture')
class HiddenEndpointFixtureController {
  @ApiExcludeEndpoint()
  @Post('hidden')
  hidden(@Body() _b: UndocumentedDto) {}
  @Post('shown') shown(@Body() _b: UndocumentedDto) {}
}

describe('PREFLIGHT G4.1 — unpublished handlers keep validation, not Swagger parity', () => {
  it('waives only Swagger findings on excluded controllers and endpoints', () => {
    expect(
      auditController(HiddenFixtureController, 'h', new Set()).violations,
    ).toEqual([
      'h HiddenFixtureController.undoc query[k] QUERY_KEYED_NO_PIPE',
      'h HiddenFixtureController.erased body WHOLE_NOT_CLASS:Object',
    ]);
    expect(
      auditController(HiddenEndpointFixtureController, 'e', new Set())
        .violations,
    ).toEqual([
      'e HiddenEndpointFixtureController.shown body PROPERTY_UNDOCUMENTED:UndocumentedDto.name',
    ]);
  });
});

describe('PREFLIGHT G4.1 — classifier rejects each counterexample', () => {
  const declared = declaredEmptyNames([FIXTURE_SOURCE]);
  const found = auditController(FixtureController, 'f', declared).violations;
  const at = (handler: string) =>
    found.filter((v) => v.startsWith(`f FixtureController.${handler} `));

  it('recognises the fixture as a controller and counts its bindings', () => {
    expect(isController(FixtureController)).toBe(true);
    expect(isController(GoodDto)).toBe(false);
    const audit = auditController(FixtureController, 'f', declared);
    expect(audit.handlers).toBe(14);
    expect(audit.keyedBindings).toBe(3);
  });

  it('accepts validated + documented DTOs, nested DTOs and items pipes', () => {
    expect(at('good')).toEqual([]);
    expect(at('arrayGood')).toEqual([]);
    expect(at('keyedGood')).toEqual([]);
    expect(at('declared')).toEqual([]);
  });

  it('rejects erased, undocumented, unvalidated and unresolved contracts', () => {
    expect(at('record')).toEqual([
      'f FixtureController.record body WHOLE_NOT_CLASS:Object',
    ]);
    expect(at('undoc')).toEqual([
      'f FixtureController.undoc body PROPERTY_UNDOCUMENTED:UndocumentedDto.name',
    ]);
    expect(at('unval')).toEqual([
      'f FixtureController.unval body PROPERTY_UNVALIDATED:UnvalidatedDto.extra',
    ]);
    expect(at('nested')).toEqual([
      'f FixtureController.nested body PROPERTY_UNDOCUMENTED:BadChildDto.count',
    ]);
    expect(at('untyped')).toEqual([
      'f FixtureController.untyped body NESTED_TYPE_UNRESOLVED:UntypedNestedDto.child',
    ]);
    expect(at('accidental')).toEqual([
      'f FixtureController.accidental query DTO_NOT_VALIDATED:AccidentalEmptyDto',
    ]);
  });

  it('rejects keyed and array bindings without their own contract', () => {
    expect(at('keyedBody')).toEqual([
      'f FixtureController.keyedBody body[name] BODY_KEYED_NOT_DTO',
    ]);
    expect(at('keyedBad')).toEqual([
      'f FixtureController.keyedBad query[limit] QUERY_KEYED_UNDOCUMENTED',
      'f FixtureController.keyedBad query[limit] QUERY_KEYED_NO_PIPE',
    ]);
    expect(at('arrayBad')).toEqual([
      'f FixtureController.arrayBad body ARRAY_WITHOUT_ITEMS_PIPE',
    ]);
    expect(at('arrayUndoc')).toEqual([
      'f FixtureController.arrayUndoc body ARRAY_BODY_UNDOCUMENTED',
    ]);
  });

  it('admits an empty DTO only with the INV-CONTRACT-011 declaration', () => {
    expect(declared.has('DeclaredNoKeysDto')).toBe(true);
    expect(declared.has('AccidentalEmptyDto')).toBe(false);
    expect(auditDto(DeclaredNoKeysDto, new Set())).toEqual([
      'DTO_NOT_VALIDATED:DeclaredNoKeysDto',
    ]);
  });
});
