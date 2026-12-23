/**
 * Wiring wave a2: the aggregate module boots with its real providers (only the
 * database is replaced), resolves every provider and controller of every
 * module it imports, and is mounted by the application module.
 */
import type { Type } from '@nestjs/common';
import { ParticipationDefinitionController } from '../analytics/participation-definition.controller';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { SubjectCatalogueController } from '../billing/subject-catalogue.controller';
import { SUBJECT_CATALOGUE_APPROVERS } from '../billing/subject-catalogue.ports';
import { loadAppModule } from '../common/testing/app-module-routes.spec-helper';
import { AcademicProgrammeController } from '../institution-rules/academic-programme.controller';
import { compileWiring } from '../institution-rules/wave-wiring.spec-helper';
import { NAMED_APPROVER } from '../locale-policy/locale-policy-authority.ports';
import { LocalePolicyJurisdictionLifecycleController } from '../locale-policy/locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyLegalHoldController } from '../locale-policy/locale-policy-legal-hold.controller';
import { LocalePolicyVariantLifecycleController } from '../locale-policy/locale-policy-variant-lifecycle.controller';
import { WaveA2WiringModule } from './wave-a2.wiring.module';

type Provider =
  | Type<object>
  | { provide: Type<object> | symbol | (abstract new () => object) };

const listOf = <T>(key: string, module: object): T[] =>
  (Reflect.getMetadata(key, module) as T[] | undefined) ?? [];

const modules = listOf<Type<object>>('imports', WaveA2WiringModule);
const declared = modules.flatMap((module) => [
  ...listOf<Provider>('providers', module),
  ...listOf<Provider>('controllers', module),
]);
const tokenOf = (provider: Provider) =>
  typeof provider === 'function' ? provider : provider.provide;
const tokens = [...new Set(declared.map(tokenOf))];
const user = {
  sub: '30000000-0000-4000-8000-000000000001',
  tenant_id: '10000000-0000-4000-8000-000000000001',
};

describe('wiring wave a2 aggregate module', () => {
  it('imports the five modules of the wave and declares the six new controllers', () => {
    expect(modules.map((module) => module.name).sort()).toEqual([
      'ApproverGrantsModule',
      'BillingModule',
      'InstitutionRulesModule',
      'LocalePolicyLifecycleModule',
      'ParticipationDefinitionLifecycleModule',
    ]);
    expect(tokens).toEqual(
      expect.arrayContaining([
        LocalePolicyVariantLifecycleController,
        LocalePolicyJurisdictionLifecycleController,
        LocalePolicyLegalHoldController,
        SubjectCatalogueController,
        AcademicProgrammeController,
        ParticipationDefinitionController,
      ]),
    );
  });

  it('boots and resolves every provider and controller of its modules', async () => {
    const { app, resolve } = await compileWiring(WaveA2WiringModule, {});
    const unresolved: string[] = [];
    for (const token of tokens) {
      const found = await resolve<object>(token as Type<object>, user);
      if (!found) unresolved.push(String(token));
    }
    expect(tokens.length).toBeGreaterThan(40);
    expect(unresolved).toEqual([]);
    for (const port of [NAMED_APPROVER, SUBJECT_CATALOGUE_APPROVERS])
      await expect(resolve<object>(port, user)).resolves.toBeInstanceOf(
        NamedApproverService,
      );
    await app.close();
  });

  it('is mounted by the application module', () => {
    const imports = listOf<unknown>('imports', loadAppModule());
    expect(imports).toContain(WaveA2WiringModule);
  });
});
