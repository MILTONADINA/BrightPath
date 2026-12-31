import { MODULE_METADATA } from '@nestjs/common/constants';
import type { Provider, Type } from '@nestjs/common';
import { AssessmentsModule } from './assessments.module';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import {
  LMS_QUIZ_AUTHORITY_VERSIONS,
  LMS_QUIZ_CAPABILITY_GRANTS,
} from './lms-quiz-model-ports';
import { NamedLmsQuizModelGrants } from './named-lms-quiz-model-grants';
import { TeachingAssignmentQuizVersions } from './teaching-assignment-quiz-versions';

const metadata = <T>(key: string) =>
  Reflect.getMetadata(key, AssessmentsModule) as T;

describe('AssessmentsModule', () => {
  // BPB-LMS-QUIZ-MODEL: a named school grant and the live teaching assignment.
  it('binds the LMS quiz grant and authority-version ports to their sources', () => {
    const providers = metadata<Provider[]>(MODULE_METADATA.PROVIDERS);
    expect(providers).toContainEqual({
      provide: LMS_QUIZ_CAPABILITY_GRANTS,
      useClass: NamedLmsQuizModelGrants,
    });
    expect(providers).toContainEqual({
      provide: LMS_QUIZ_AUTHORITY_VERSIONS,
      useClass: TeachingAssignmentQuizVersions,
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
