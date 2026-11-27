import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { FinanceGatewaySettingsController } from '../finance/finance-gateway-settings.controller';

/**
 * DEC-SETTINGS (decided 2026-11-18): the finance M-Pesa writer
 * (POST /finance/settings/mpesa) is canonical. The settings module must not
 * expose a second M-Pesa credential route, whatever controller it lives in.
 */
function routes(controller: new (...a: never[]) => unknown) {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => proto[name])
    .filter(
      (fn) => Reflect.getMetadata(PATH_METADATA, fn as object) !== undefined,
    )
    .map((fn) => ({
      path: `${base}/${String(Reflect.getMetadata(PATH_METADATA, fn as object))}`,
      method: Reflect.getMetadata(
        METHOD_METADATA,
        fn as object,
      ) as RequestMethod,
    }));
}

describe('DEC-SETTINGS one M-Pesa credential writer', () => {
  it('DEC-SETTINGS no settings-module controller routes any M-Pesa path', () => {
    const dir = __dirname;
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.controller.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(path.join(dir, file)) as Record<string, unknown>;
      for (const exported of Object.values(mod)) {
        if (typeof exported !== 'function') continue;
        const found = routes(exported as never).filter((r) =>
          /mpesa/i.test(r.path),
        );
        expect({ file, found }).toEqual({ file, found: [] });
      }
    }
  });

  it('DEC-SETTINGS the canonical finance writer still exists', () => {
    expect(routes(FinanceGatewaySettingsController as never)).toEqual(
      expect.arrayContaining([
        { path: 'finance/settings/mpesa', method: RequestMethod.POST },
        { path: 'finance/settings/mpesa', method: RequestMethod.GET },
      ]),
    );
  });
});
