import { ServiceUnavailableException } from '@nestjs/common';

/** J089: neither reading unapproved content nor saving its results is admitted. */
export function refusePracticeCatalogue(): never {
  throw new ServiceUnavailableException({
    code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
    message:
      'Practice tests are not available until curriculum scope, supplier and content rights are approved.',
  });
}
