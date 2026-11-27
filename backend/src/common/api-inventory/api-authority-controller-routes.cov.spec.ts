import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanApiAuthorityControllerRoutes } from './api-authority-controller-routes.helper';

describe('scanApiAuthorityControllerRoutes coverage gaps', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'ctl-scan-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('reports non-literal controller prefixes and route paths instead of guessing', () => {
    mkdirSync(join(root, 'nested'));
    writeFileSync(
      join(root, 'dyn-prefix.controller.ts'),
      "const P = 'x';\n@Controller(P)\nexport class DynPrefix { @Get('a') a() {} }\n",
    );
    writeFileSync(
      join(root, 'nested', 'dyn-route.controller.ts'),
      "@Controller('ok')\nexport class DynRoute {\n  @Get(`t${1}`) a() {}\n  @Post('b') b() {}\n}\n",
    );
    writeFileSync(
      join(root, 'ignored.service.ts'),
      "@Controller('no')\nexport class X {}\n",
    );
    const scan = scanApiAuthorityControllerRoutes(root);
    expect(scan.unsupported).toEqual([
      `${join(root, 'dyn-prefix.controller.ts')}:DynPrefix`,
      `${join(root, 'nested', 'dyn-route.controller.ts')}:Get`,
    ]);
    expect(scan.routeKeys).toHaveLength(1);
    expect(scan.routeKeys[0].toLowerCase()).toContain('/api/v1/ok/b');
  });
});
