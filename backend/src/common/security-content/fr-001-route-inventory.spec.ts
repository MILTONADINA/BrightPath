import { mkdtempSync } from '../../../test/temp-root';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  compareWithBaseline,
  dtoBoundFindings,
  inventoryControllers,
  isRawBindingType,
  listSourceFiles,
  routeBindingFindings,
} from './route-inventory.helper';
import { DEFAULT_JSON_BODY_CAP_BYTES } from './body-cap.middleware';

const SRC = path.resolve(__dirname, '..', '..');
const BASELINE = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, 'route-inventory.baseline.json'),
    'utf8',
  ),
) as { routeBindings: string[]; dtoBounds: string[] };
const controllers = listSourceFiles(SRC, /\.controller\.ts$/);
const dtos = listSourceFiles(SRC, /\.dtos?\.ts$/);
const entries = inventoryControllers(controllers, SRC);

function tmpFile(name: string, text: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'f79-inv-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
  return file;
}

describe('FR-001 / FR-005 route inventory (every handler, not a sample)', () => {
  it('inventories every controller handler with method, path and body cap', () => {
    expect(controllers.length).toBeGreaterThan(400);
    expect(entries.length).toBeGreaterThan(1500);
    for (const e of entries) {
      expect(e.path.startsWith('/api/v1/')).toBe(true);
      if (e.method === 'POST' || e.method === 'PUT' || e.method === 'PATCH') {
        expect(e.bodyCapBytes).toBeGreaterThanOrEqual(
          DEFAULT_JSON_BODY_CAP_BYTES,
        );
      }
    }
  });

  it('no handler binds a raw any/Record/inline body or query beyond the ratchet baseline', () => {
    const { added, stale } = compareWithBaseline(
      routeBindingFindings(entries),
      BASELINE.routeBindings,
    );
    expect(added).toEqual([]);
    expect(stale).toEqual([]);
  });
});

describe('FR-014 / FR-015 DTO bounds inventory', () => {
  it('every string, array, nested object and page size is bounded beyond the ratchet baseline', () => {
    const { added, stale } = compareWithBaseline(
      dtoBoundFindings(dtos, SRC),
      BASELINE.dtoBounds,
    );
    expect(added).toEqual([]);
    expect(stale).toEqual([]);
  });
});

describe('route inventory helper (mutation proof on fixtures)', () => {
  const controller = tmpFile(
    'x.controller.ts',
    `@Controller('things')
    export class ThingsController {
      @Post() create(@Body() body: any) {}
      @Patch(':id') update(@Param('id') id: string, @Body() dto: UpdateThingDto) {}
      @Get() list(@Query() q: Record<string, string>) {}
      @Get('ok') ok(@Query() q: ListThingsQueryDto) {}
      @Delete(':id') remove() {}
      helper() {}
    }
    class NotAController { @Get() x() {} }`,
  );
  const dto = tmpFile(
    'x.dto.ts',
    `export class ThingDto {
      @IsString() name: string;
      @IsString() @MaxLength(10) short: string;
      @IsString() @IsUUID() id: string;
      @IsArray() tags: string[];
      @IsArray() @ArrayMaxSize(5) ok: string[];
      @IsObject() @Type(() => ChildDto) child: ChildDto;
      @ApiProperty() limitInResponse: number;
      @ApiProperty() @Type(() => ChildDto) responseChild: ChildDto;
      @Type(() => Number) n: number;
      @ValidateNested() @Type(() => ChildDto) good: ChildDto;
      @Max(500) limit: number;
      @Max(100) take: number;
      @IsInt() pageSize: number;
      plain: string;
    }`,
  );

  it('flags raw body/query bindings and records caps', () => {
    const inv = inventoryControllers([controller], path.dirname(controller));
    expect(inv.map((e) => `${e.method} ${e.path} ${e.bodyCapBytes}`)).toEqual([
      `POST /api/v1/things ${DEFAULT_JSON_BODY_CAP_BYTES}`,
      `PATCH /api/v1/things/:id ${DEFAULT_JSON_BODY_CAP_BYTES}`,
      'GET /api/v1/things null',
      'GET /api/v1/things/ok null',
      'DELETE /api/v1/things/:id null',
    ]);
    expect(routeBindingFindings(inv).map((f) => f.rule)).toEqual([
      'raw_body_type',
      'raw_query_type',
    ]);
  });

  it('flags unbounded DTO properties', () => {
    expect(
      dtoBoundFindings([dto], path.dirname(dto)).map((f) => f.fingerprint),
    ).toEqual([
      'string_without_max_length|x.dto.ts|ThingDto.name',
      'array_without_max_size|x.dto.ts|ThingDto.tags',
      'nested_without_validate_nested|x.dto.ts|ThingDto.child',
      'page_size_over_100|x.dto.ts|ThingDto.limit',
      'page_size_over_100|x.dto.ts|ThingDto.pageSize',
    ]);
  });

  it('classifies binding types', () => {
    for (const raw of [
      '',
      'any',
      'unknown',
      'object',
      'Object',
      'Record<string, any>',
      '{ a: string }',
      'Partial<X>',
      'any[]',
    ]) {
      expect(isRawBindingType(raw)).toBe(true);
    }
    for (const ok of ['CreateThingDto', 'string', 'ThingDto[]'])
      expect(isRawBindingType(ok)).toBe(false);
    expect(isRawBindingType(null)).toBe(false);
  });

  it('compares against a baseline in both directions', () => {
    expect(
      compareWithBaseline([{ rule: 'raw_body_type', fingerprint: 'a' }], ['b']),
    ).toEqual({ added: ['a'], stale: ['b'] });
  });
});
