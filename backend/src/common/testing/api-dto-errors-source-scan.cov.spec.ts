import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  productionSourceFiles,
  scanAuthorityRouteParameters,
  scanNestedValidation,
  scanValidationPipeOverrides,
} from './api-dto-errors-source-scan';

describe('api-dto-errors source scan coverage gaps', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'dto-scan-'));
    mkdirSync(join(root, 'common', 'testing'), { recursive: true });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const put = (rel: string, text: string) =>
    writeFileSync(join(root, rel), text);

  it('lists only production sources, sorted', () => {
    put('b.ts', 'export {}');
    put('a.ts', 'export {}');
    put('a.spec.ts', 'export {}');
    put('a.d.ts', 'export {}');
    put(join('common', 'testing', 'x.ts'), 'export {}');
    expect(
      productionSourceFiles(root).map((f) => f.slice(root.length + 1)),
    ).toEqual(['a.ts', 'b.ts']);
  });

  it('flags a controller route that reads an authority field through a named extractor', () => {
    put(
      'x.controller.ts',
      [
        'class C {',
        "  list(@Query('tenant_id') t: string, @Body('name') n: string, @Req() r: unknown) {}",
        "  update(@Param('role') role: string) {}",
        '}',
        'class Plain { m(@Bare() x: string, @make()() y: string) {} }',
      ].join('\n'),
    );
    put('not-a-route.ts', "class D { m(@Query('tenant_id') t: string) {} }");
    expect(scanAuthorityRouteParameters(root).map((f) => f.id)).toEqual([
      'x.controller.ts::C.list:query:tenant_id',
      'x.controller.ts::C.update:param:role',
    ]);
  });

  it('finds nested DTO properties without @Type and ignores computed property names', () => {
    put(
      'dto.ts',
      [
        'class Child {}',
        'class Dto {',
        '  @ValidateNested() bad: Child;',
        '  @ValidateNested() @Type(() => Child) good: Child;',
        "  @ValidateNested() ['computed']: Child;",
        '}',
      ].join('\n'),
    );
    expect(scanNestedValidation(root).map((f) => f.id)).toEqual([
      'dto.ts::Dto.bad:nested-without-type',
    ]);
  });

  it('finds local validation pipes, @UsePipes and disabled whitelist options', () => {
    put(
      'pipe.ts',
      [
        'class P {',
        '  @UsePipes(x)',
        '  m() { return new ValidationPipe({ whitelist: false, "forbidNonWhitelisted": false, transform: true }); }',
        '  @Other() n() {}',
        '  @Plain n2() {}',
        '}',
        'const other = { whitelist: true };',
        'const computed = { [k]: 1, whitelist: true };',
      ].join('\n'),
    );
    const kinds = scanValidationPipeOverrides(root)
      .map((f) => f.kind)
      .sort();
    expect(kinds).toEqual([
      'forbidNonWhitelisted-false',
      'new-validation-pipe',
      'use-pipes',
      'whitelist-false',
    ]);
  });
});
