import type { Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { LearnerMembershipModule } from '../learner-membership/learner-membership.module';
import { ProgressionPolicyVersionsService } from '../learner-membership/progression-policy-versions.service';

// AppModule validates production configuration as soon as it is imported. Only
// its import list is read here, so the ConfigModule factory is replaced.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');
afterAll(() => configForRoot.mockRestore());

const wiringPath = join(__dirname, 'wave-n.wiring.module');
function wiring(): Type {
  expect(existsSync(`${wiringPath}.ts`)).toBe(true);
  return jest.requireActual<{ WaveNWiringModule: Type }>(wiringPath)
    .WaveNWiringModule;
}

describe('wave n aggregate module', () => {
  it('is imported by AppModule', () => {
    const wave = wiring();
    expect(Reflect.getMetadata('imports', AppModule)).toContain(wave);
  });

  it('compiles with its real providers and binds the publisher to the named-approver check', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [wiring()],
    }).compile();
    const contextId = ContextIdFactory.create();
    moduleRef.registerRequestByContextId(
      { user: { tenant_id: 'tenant-of-the-request' } },
      contextId,
    );
    const service = await moduleRef.resolve(
      ProgressionPolicyVersionsService,
      contextId,
      { strict: false },
    );
    expect(Reflect.get(service, 'approvers')).toBeInstanceOf(
      NamedApproverService,
    );
    await moduleRef.close();
  });

  it('leaves one registration of the publisher', () => {
    expect(
      Reflect.getMetadata('providers', LearnerMembershipModule),
    ).not.toContain(ProgressionPolicyVersionsService);
  });
});
