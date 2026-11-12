import { RequestMethod } from '@nestjs/common';
import { LEGACY_FILE_PATH_KEY } from '../common/decorators/legacy-file-path.decorator';
import { LEGACY_FILE_CONTROLLERS } from './legacy-file-path-registry';

export interface LegacyHandlerRoute {
  readonly controller: string;
  readonly handler: string;
  readonly method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  readonly path: string;
}

const METHODS: Record<number, LegacyHandlerRoute['method']> = {
  [RequestMethod.GET]: 'get',
  [RequestMethod.POST]: 'post',
  [RequestMethod.PUT]: 'put',
  [RequestMethod.PATCH]: 'patch',
  [RequestMethod.DELETE]: 'delete',
};

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111';

/** Enumerates every legacy-marked handler from the controller metadata graph. */
export function enumerateLegacyHandlers(): LegacyHandlerRoute[] {
  const out: LegacyHandlerRoute[] = [];
  for (const controller of LEGACY_FILE_CONTROLLERS) {
    const base = String(Reflect.getMetadata('path', controller) ?? '');
    const proto = controller.prototype as unknown as Record<string, unknown>;
    for (const handler of Object.getOwnPropertyNames(proto)) {
      const fn = proto[handler];
      if (handler === 'constructor' || typeof fn !== 'function') continue;
      if (Reflect.getMetadata(LEGACY_FILE_PATH_KEY, fn) !== true) continue;
      const method = METHODS[Number(Reflect.getMetadata('method', fn))];
      const sub = String(Reflect.getMetadata('path', fn) ?? '');
      const joined = [base, sub].filter((p) => p && p !== '/').join('/');
      out.push({
        controller: controller.name,
        handler,
        method: method ?? 'post',
        path: '/' + joined.replace(/:[A-Za-z]+/g, SAMPLE_UUID),
      });
    }
  }
  return out;
}
