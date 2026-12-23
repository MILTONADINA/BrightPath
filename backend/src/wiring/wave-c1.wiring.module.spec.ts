/**
 * The wave c1 aggregate module boots with its real providers, every provider
 * and controller of every module it imports resolves, and the app imports it.
 */
import type { InjectionToken, Provider, Type } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TENANT, world } from '../approver-grants/approver-grants.spec-helper';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { WaveC1WiringModule } from './wave-c1.wiring.module';

/** Only what other modules own is mocked; a missing wave provider still fails. */
const outsideTheWave = (token: unknown) =>
  /Alumni|ALUMNI|Tvet|TVET|Evidence|EVIDENCE|NamedApprover|NAMED_APPROVER|ApproverGrants/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

const metadata = <Value>(key: string, module: Type): Value[] => {
  const found: unknown = Reflect.getMetadata(key, module);
  return Array.isArray(found) ? found : [];
};
const tokenOf = (provider: Provider): InjectionToken =>
  typeof provider === 'function' ? provider : provider.provide;
const nameOf = (token: InjectionToken): string =>
  typeof token === 'function' ? token.name : String(token);

const MODULES = metadata<Type>('imports', WaveC1WiringModule);
const MEMBERS: [string, InjectionToken][] = MODULES.flatMap((module) =>
  [
    ...metadata<Provider>('providers', module).map(tokenOf),
    ...metadata<Type>('controllers', module),
  ].map((token): [string, InjectionToken] => [
    `${module.name} ${nameOf(token)}`,
    token,
  ]),
);

async function booted() {
  const w = world();
  const module = await Test.createTestingModule({
    imports: [WaveC1WiringModule],
  })
    .useMocker(outsideTheWave)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    // Needs a real key from the environment; no test here encrypts.
    .overrideProvider(EncryptionService)
    .useValue({})
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  return { module, context };
}

describe('WaveC1WiringModule', () => {
  let app: Awaited<ReturnType<typeof booted>>;
  beforeAll(async () => {
    app = await booted();
  });
  afterAll(() => app.module.close());

  it('imports every module of the wave, outcomes ahead of alumni', () => {
    expect(MODULES.map((module) => module.name)).toEqual([
      'ApproverGrantsModule',
      'AlumniOutcomesModule',
      'AlumniModule',
      'TvetModule',
    ]);
  });

  it.each(MEMBERS)('resolves %s', async (_, token) => {
    await expect(
      app.module.resolve(token, app.context, { strict: false }),
    ).resolves.toBeDefined();
  });

  it('is imported by the application module', () => {
    const source = jest
      .requireActual<typeof import('node:fs')>('node:fs')
      .readFileSync(`${__dirname}/../app.module.ts`, 'utf8');
    expect(source).toContain(
      "import { WaveC1WiringModule } from './wiring/wave-c1.wiring.module';",
    );
    expect(source).toMatch(/^ {4}WaveC1WiringModule,$/m);
  });
});
