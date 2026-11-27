import 'reflect-metadata';
import { validate, ValidatorOptions } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CorrectRecognitionAwardDto,
  CreateRecognitionDefinitionDto,
  PublishRecognitionAwardDto,
} from './dto/recognition.dto';
import { AnalyticsPageQueryDto } from './dto/analytics-page-query.dto';

// Same policy as the global ValidationPipe in backend/src/app-setup.ts.
const APP_PIPE: ValidatorOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
};

const UUID_A = '90000000-0000-4000-8000-000000000001';
const UUID_B = '90000000-0000-4000-8000-000000000002';
const UUID_C = '90000000-0000-4000-8000-000000000003';

function definitionBody(extra: Record<string, unknown> = {}) {
  return {
    code: 'reading-champion',
    criteria: { minimumBooks: 5 },
    criteriaKind: 'milestone',
    audience: 'learner_and_authorised_staff',
    altText: 'Gold badge with an open book',
    correctionRule: 'corrections append a new version',
    consentRef: 'consent-2026-term1',
    effectiveFrom: '2026-11-01T00:00:00Z',
    ...extra,
  };
}

function fieldsRejected(errors: { property: string }[]): string[] {
  return errors.map((e) => e.property);
}

describe('FR-011 recognition request contract', () => {
  it('FR-011 accepts a well-formed definition body with no scope or approver fields', async () => {
    const dto = plainToInstance(
      CreateRecognitionDefinitionDto,
      definitionBody(),
    );
    expect(await validate(dto, APP_PIPE)).toHaveLength(0);
  });

  it('FR-011 refuses client-supplied tenant, school, approver and activation fields', async () => {
    const dto = plainToInstance(
      CreateRecognitionDefinitionDto,
      definitionBody({
        tenantId: UUID_A,
        organizationId: UUID_B,
        approvedBy: UUID_C,
        is_public: true,
      }),
    );
    const props = fieldsRejected(await validate(dto, APP_PIPE));
    expect(props).toEqual(
      expect.arrayContaining([
        'tenantId',
        'organizationId',
        'approvedBy',
        'is_public',
      ]),
    );
  });

  it('FR-011 refuses a client audience list: audience is one fixed value', async () => {
    const dto = plainToInstance(
      CreateRecognitionDefinitionDto,
      definitionBody({ audience: ['public', 'guardians'] }),
    );
    expect(fieldsRejected(await validate(dto, APP_PIPE))).toContain('audience');
  });

  it('FR-011 refuses a definition body with blank alt text', async () => {
    const dto = plainToInstance(
      CreateRecognitionDefinitionDto,
      definitionBody({ altText: '' }),
    );
    expect(fieldsRejected(await validate(dto, APP_PIPE))).toContain('altText');
  });

  it('FR-011 award body requires an intent id, a definition and a learner reference only', async () => {
    const ok = plainToInstance(PublishRecognitionAwardDto, {
      intent_id: UUID_A,
      definitionId: UUID_B,
      studentRef: UUID_C,
    });
    expect(await validate(ok, APP_PIPE)).toHaveLength(0);

    const scoped = plainToInstance(PublishRecognitionAwardDto, {
      intent_id: UUID_A,
      definitionId: UUID_B,
      studentRef: UUID_C,
      tenantId: UUID_A,
      studentIds: [UUID_C],
    });
    expect(fieldsRejected(await validate(scoped, APP_PIPE))).toEqual(
      expect.arrayContaining(['tenantId', 'studentIds']),
    );
  });

  it('FR-011 correction body refuses a client-chosen school and needs an intent id', async () => {
    const scoped = plainToInstance(CorrectRecognitionAwardDto, {
      intent_id: UUID_A,
      reason: 'name spelt wrongly',
      organizationId: UUID_B,
    });
    expect(fieldsRejected(await validate(scoped, APP_PIPE))).toContain(
      'organizationId',
    );

    const missing = plainToInstance(CorrectRecognitionAwardDto, {
      reason: 'name spelt wrongly',
    });
    expect(fieldsRejected(await validate(missing, APP_PIPE))).toContain(
      'intent_id',
    );
  });

  it('FR-011 lists are paginated: a page above 100 is refused', async () => {
    const page = plainToInstance(AnalyticsPageQueryDto, { limit: '101' });
    expect(fieldsRejected(await validate(page, APP_PIPE))).toContain('limit');
  });
});
