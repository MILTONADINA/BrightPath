import { Scope, type Type } from '@nestjs/common';
import { ContextIdFactory, ModuleRef } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { DutyConflictsModule } from '../auth/duty-conflicts/duty-conflicts.module';
import { CohortProfilesModule } from '../cohort-profiles/cohort-profiles.module';
import { CommAudienceModule } from '../communication/audiences/comm-audience.module';
import { CommQuietHoursPolicyModule } from '../communication/quiet-hours-policy/comm-quiet-hours-policy.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseEvidenceModule } from '../security/release-evidence/release-evidence.module';
import { WaveDWiringModule } from './wave-d.wiring.module';

const WAVE_MODULES: readonly Type<object>[] = [
  ApproverGrantsModule,
  DutyConflictsModule,
  ReleaseEvidenceModule,
  CommAudienceModule,
  CommQuietHoursPolicyModule,
  CohortProfilesModule,
];

type Token = string | symbol | Type<object>;
type Declared = Type<object> | { provide: Token };

const declared = (module: Type<object>, key: string): Token[] => {
  const list: Declared[] = Reflect.getMetadata(key, module) ?? [];
  return list.map((item) => ('provide' in item ? item.provide : item));
};

describe('WaveDWiringModule', () => {
  it('imports every module of wave d and nothing else', () => {
    expect(Reflect.getMetadata('imports', WaveDWiringModule)).toEqual(
      WAVE_MODULES,
    );
  });

  it('boots and resolves every provider and controller it brings in', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, WaveDWiringModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    const contextId = ContextIdFactory.create();
    moduleRef.registerRequestByContextId({ user: {} }, contextId);

    const unresolved: string[] = [];
    let resolved = 0;
    for (const module of WAVE_MODULES) {
      const tokens = [
        ...declared(module, 'providers'),
        ...declared(module, 'controllers'),
      ];
      const here = moduleRef.select(module);
      const introspector = here.get(ModuleRef, { strict: true });
      for (const token of tokens) {
        const instance: unknown =
          introspector.introspect(token).scope === Scope.DEFAULT
            ? here.get(token, { strict: true })
            : await here.resolve(token, contextId, { strict: true });
        if (instance === undefined || instance === null) {
          unresolved.push(`${module.name}: ${String(token)}`);
        }
        resolved += 1;
      }
    }

    expect(unresolved).toEqual([]);
    expect(resolved).toBeGreaterThan(30);
    await moduleRef.close();
  });
});
