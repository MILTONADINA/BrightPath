import type { Provider, Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { compileForRequest } from '../departments/school-records/approver-binding.spec-helper';
import { DepartmentMembershipModule } from '../departments/school-records/department-membership.module';
import { SchoolNamedApprovers } from '../departments/school-records/school-named-approvers';
import { SCHOOL_RECORD_APPROVERS } from '../departments/school-records/school-record.types';
import { SubjectAssignmentModule } from '../hod/subject-assignments/subject-assignment.module';
import { MilestoneDefinitionModule } from '../institution/services/milestone-definitions/milestone-definition.module';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { WAVE_A1_CATALOGUE_ENTRIES } from '../release-catalogue/fragments/wave-a1.entries';
import { LEARNER_RECORD_AUTHORITY } from '../students/learner-records/learner-record-authority.port';
import { NamedLearnerRecordAuthority } from '../students/learner-records/learner-record-named-authority';
import { LearnerRecordsModule } from '../students/learner-records/learner-records.module';
import { WaveA1WiringModule } from './wave-a1.wiring.module';

// AppModule validates production configuration as soon as it is imported; only
// its decorator metadata is read here (as app.module.spec.ts does).
jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');

function metadata<T>(key: string, module: Type): T[] {
  const listed: T[] | undefined = Reflect.getMetadata(key, module);
  return listed ?? [];
}

const tokenOf = (provider: Provider) =>
  typeof provider === 'function' ? provider : provider.provide;

const isToken = (token: unknown): token is Type<object> | string | symbol =>
  ['function', 'string', 'symbol'].includes(typeof token);

describe('wave a1 wiring module', () => {
  it('imports every module of the wave', () => {
    expect(metadata<Type>('imports', WaveA1WiringModule)).toEqual([
      ApproverGrantsModule,
      DepartmentMembershipModule,
      SubjectAssignmentModule,
      MilestoneDefinitionModule,
      LearnerRecordsModule,
    ]);
  });

  it('boots and resolves every provider and controller of every module it imports', async () => {
    const { resolve } = await compileForRequest(WaveA1WiringModule, {});
    let resolved = 0;
    for (const module of metadata<Type>('imports', WaveA1WiringModule)) {
      const tokens = [
        ...metadata<Provider>('providers', module).map(tokenOf),
        ...metadata<Type>('controllers', module),
      ];
      for (const token of tokens) {
        if (!isToken(token)) throw new Error('a provider without a token');
        await expect(resolve<object>(token)).resolves.toBeDefined();
        resolved += 1;
      }
    }
    expect(resolved).toBeGreaterThan(20);
  });

  it('binds each approver port of the wave to the school-named grant', async () => {
    const { resolve } = await compileForRequest(WaveA1WiringModule, {});
    await expect(
      resolve<object>(SCHOOL_RECORD_APPROVERS),
    ).resolves.toBeInstanceOf(SchoolNamedApprovers);
    await expect(
      resolve<object>(LEARNER_RECORD_AUTHORITY),
    ).resolves.toBeInstanceOf(NamedLearnerRecordAuthority);
  });

  // Routes without entries, or entries without routes, would both be a half
  // wave: the application and the catalogue take it together.
  it('is imported by the application exactly when its entries are in the catalogue', () => {
    const wired = metadata<unknown>('imports', AppModule).includes(
      WaveA1WiringModule,
    );
    const ids = new Set(
      WAVE_A1_CATALOGUE_ENTRIES.map((entry) => entry.catalogue_operation_id),
    );
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
        ids.has(entry.catalogue_operation_id),
      ),
    ).toEqual(wired ? WAVE_A1_CATALOGUE_ENTRIES : []);
  });
});
