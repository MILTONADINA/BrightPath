import { MODULE_METADATA } from '@nestjs/common/constants';
import type { Provider, Type } from '@nestjs/common';
import { AssessmentsModule } from './assessments.module';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import {
  DenyAllLmsQuizCapabilityGrants,
  LMS_QUIZ_AUTHORITY_VERSIONS,
  LMS_QUIZ_CAPABILITY_GRANTS,
  UnresolvedLmsQuizAuthorityVersions,
} from './lms-quiz-model-ports';

const metadata = <T>(key: string) =>
  Reflect.getMetadata(key, AssessmentsModule) as T;

describe('AssessmentsModule', () => {
  // BPB-LMS-QUIZ-MODEL: until owner-approved sources exist the quiz grant and
  // authority-version ports are bound to their deny/unresolved defaults.
  it('binds the LMS quiz grant and authority-version ports deny-by-default', () => {
    const providers = metadata<Provider[]>(MODULE_METADATA.PROVIDERS);
    expect(providers).toContainEqual({
      provide: LMS_QUIZ_CAPABILITY_GRANTS,
      useClass: DenyAllLmsQuizCapabilityGrants,
    });
    expect(providers).toContainEqual({
      provide: LMS_QUIZ_AUTHORITY_VERSIONS,
      useClass: UnresolvedLmsQuizAuthorityVersions,
    });
  });

  it('serves the assessment read and write controllers and exports only AssessmentsService', () => {
    const controllers = metadata<Type[]>(MODULE_METADATA.CONTROLLERS);
    expect(controllers).toEqual(
      expect.arrayContaining([
        AssessmentsController,
        AssessmentsReadController,
      ]),
    );
    expect(metadata<unknown[]>(MODULE_METADATA.EXPORTS)).toEqual([
      AssessmentsService,
    ]);
  });
});
