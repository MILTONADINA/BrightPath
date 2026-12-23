/**
 * Feature 30 FR-030: the application serves the naming routes. A controller
 * that no mounted module registers answers nothing.
 */
import { ConfigModule } from '@nestjs/config';
import { ApproverGrantsHttpModule } from './approver-grants/approver-grants-http.module';
import { ApproverNominationsController } from './approver-grants/approver-nominations.controller';

// AppModule validates production configuration as soon as it is imported; this
// suite reads Nest decorator metadata only (see app.module.spec.ts).
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('./app.module')>('./app.module');

afterAll(() => configForRoot.mockRestore());

/** Every module class reachable from the root through static and dynamic imports. */
function mountedModules(root: object): Set<object> {
  const seen = new Set<object>();
  const walk = (value: unknown): void => {
    if (!value || value instanceof Promise) return;
    const dynamic = value as { module?: object; imports?: unknown[] };
    const forward = value as { forwardRef?: () => unknown };
    if (typeof forward.forwardRef === 'function') {
      walk(forward.forwardRef());
      return;
    }
    const target = dynamic.module ?? (value as object);
    for (const child of dynamic.imports ?? []) walk(child);
    if (seen.has(target)) return;
    seen.add(target);
    const imports = (Reflect.getMetadata('imports', target) ??
      []) as unknown[];
    for (const child of imports) walk(child);
  };
  walk(root);
  return seen;
}

it('FR-030 the application mounts the approver naming controller once', () => {
  const modules = [...mountedModules(AppModule)];
  expect(modules).toContain(ApproverGrantsHttpModule);
  const registering = modules.filter((module) =>
    (
      (Reflect.getMetadata('controllers', module) ?? []) as unknown[]
    ).includes(ApproverNominationsController),
  );
  expect(registering).toEqual([ApproverGrantsHttpModule]);
});
