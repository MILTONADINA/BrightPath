import { ValidationPipe, BadRequestException } from '@nestjs/common';
import {
  IdentityLearnerRelationshipEstablishDto,
  IdentityLearnerRelationshipListQueryDto,
} from './dto/identity-learner-relationship.dto';

/**
 * FR-002 (BP-GLOBAL-AC-002): identity write and list contracts reject unknown,
 * oversized and out-of-vocabulary input before any effect, and a list page
 * cannot exceed 100.
 */
describe('FR-002 identity relationship DTO bounds', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException(errors),
  });

  const valid = {
    intent_id: '11111111-1111-4111-8111-111111111111',
    learner_id: '22222222-2222-4222-8222-222222222222',
    party_type: 'principal',
    party_id: '33333333-3333-4333-8333-333333333333',
    purpose: 'sponsor',
    effective_from: '2026-11-17T00:00:00.000Z',
    proof_ref: 'proof-1',
  };

  it('FR-002 rejects an unknown field and an oversized proof with no partial body', async () => {
    await expect(
      pipe.transform(
        { ...valid, grades: 'hidden', proof_ref: 'x'.repeat(200) },
        { type: 'body', metatype: IdentityLearnerRelationshipEstablishDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('FR-002 a list page above 100 is rejected', async () => {
    await expect(
      pipe.transform(
        { limit: 101 },
        { type: 'query', metatype: IdentityLearnerRelationshipListQueryDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('FR-002 a closed purpose vocabulary rejects a parent shortcut', async () => {
    await expect(
      pipe.transform(
        { ...valid, purpose: 'parent' },
        { type: 'body', metatype: IdentityLearnerRelationshipEstablishDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
