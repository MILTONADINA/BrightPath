import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateIncidentDto,
  CreateSecurityRoundDto,
  IncidentQueryDto,
  RoundQueryDto,
} from './security-ops.dto';

describe('security operations DTO contracts', () => {
  const incident = {
    incident_type: 'access',
    severity: 'medium',
    title: 'Tagged incident',
    description: 'Tagged preservation description',
    location: 'North gate',
  };

  it.each([
    [CreateSecurityRoundDto, { checkpoint: 'Tagged checkpoint' }],
    [CreateIncidentDto, incident],
  ])(
    '%p rejects a headerless create without a client UUID',
    async (Dto, body) => {
      const errors = await validate(plainToInstance(Dto, body));
      expect(errors.some((error) => error.property === 'id')).toBe(true);
    },
  );

  it.each([
    [
      CreateSecurityRoundDto,
      {
        id: '30000000-0000-4000-8000-000000000001',
        checkpoint: 'Tagged checkpoint',
      },
    ],
    [
      CreateIncidentDto,
      { id: '40000000-0000-4000-8000-000000000001', ...incident },
    ],
  ])(
    '%p preserves valid offline creates with client UUIDs',
    async (Dto, body) => {
      await expect(validate(plainToInstance(Dto, body))).resolves.toHaveLength(
        0,
      );
    },
  );

  it.each([RoundQueryDto, IncidentQueryDto])(
    '%p exposes only implemented offset controls',
    async (Dto) => {
      const query = plainToInstance(Dto, {
        page: '2',
        limit: '10',
        after: 'ignored-before-fix',
        before: 'ignored-before-fix',
        sort: 'id:asc',
      });
      const errors = await validate(query, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((error) => error.property).sort()).toEqual([
        'after',
        'before',
        'sort',
      ]);
      expect(query.page).toBe(2);
      expect(query.limit).toBe(10);
    },
  );
});
