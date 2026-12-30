import 'reflect-metadata';
import * as dto from './health-admin-response.dto';

describe('health admin response dto swagger thunks', () => {
  it('resolves every lazy swagger type', () => {
    const classes = Object.values(dto).filter(
      (value): value is new () => object => typeof value === 'function',
    );
    expect(classes.length).toBeGreaterThan(0);
    const resolved: unknown[] = [];
    for (const cls of classes) {
      const props = (
        (Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          cls.prototype,
        ) ?? []) as string[]
      ).map((name) => name.replace(/^:/, ''));
      for (const prop of props) {
        const meta = Reflect.getMetadata(
          'swagger/apiModelProperties',
          cls.prototype,
          prop,
        ) as { type?: unknown };
        if (typeof meta?.type === 'function') {
          const src = Function.prototype.toString.call(meta.type);
          if (src.includes('=>')) resolved.push((meta.type as () => unknown)());
        }
      }
    }
    expect(resolved.length).toBeGreaterThan(0);
    expect(resolved.every((value) => value !== undefined)).toBe(true);
  });
});
