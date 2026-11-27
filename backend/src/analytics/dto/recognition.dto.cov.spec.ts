import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CorrectRecognitionAwardDto,
  CreateRecognitionDefinitionDto,
  PublishRecognitionAwardDto,
} from './recognition.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('recognition dto transforms', () => {
  it('coerces effective dates and accepts the only audience', async () => {
    const dto = plainToInstance(CreateRecognitionDefinitionDto, {
      code: 'badge',
      criteria: { kind: 'milestone' },
      criteriaKind: 'milestone',
      audience: 'learner_and_authorised_staff',
      altText: 'A gold book',
      correctionRule: 'supersede',
      consentRef: 'consent-1',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      effectiveTo: '2026-12-01T00:00:00.000Z',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.effectiveFrom).toBeInstanceOf(Date);
    expect(dto.effectiveTo).toBeInstanceOf(Date);
  });

  it('rejects an empty criteria object and a foreign audience', async () => {
    const dto = plainToInstance(CreateRecognitionDefinitionDto, {
      code: 'badge',
      criteria: {},
      criteriaKind: 'milestone',
      audience: 'public',
      altText: 'A gold book',
      correctionRule: 'supersede',
      consentRef: 'consent-1',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['criteria', 'audience']),
    );
  });

  it('requires uuids on publish and a reason on correction', async () => {
    const publish = plainToInstance(PublishRecognitionAwardDto, {
      intent_id: UUID,
      definitionId: UUID,
      studentRef: UUID,
    });
    expect(await validate(publish)).toHaveLength(0);
    const correct = plainToInstance(CorrectRecognitionAwardDto, {
      intent_id: UUID,
      reason: '',
    });
    expect((await validate(correct)).some((e) => e.property === 'reason')).toBe(
      true,
    );
  });
});
