import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  SecurityAuditRequestGrantDto,
  SecurityAuditVerifyDto,
} from './security-audit.dto';

const UUID = '123e4567-e89b-42d3-a456-426614174000';

describe('SecurityAuditVerifyDto numeric coercion', () => {
  it('coerces query-string sequences to integers and accepts a live range', async () => {
    const dto = plainToInstance(SecurityAuditVerifyDto, {
      from_sequence: '5',
      through_sequence: '9',
    });
    expect(dto.from_sequence).toBe(5);
    expect(dto.through_sequence).toBe(9);
    const errors = (await validate(dto)).filter((e) =>
      ['from_sequence', 'through_sequence'].includes(e.property),
    );
    expect(errors).toEqual([]);
  });

  it('rejects zero, fractional and non-numeric sequences', async () => {
    for (const [field, raw] of [
      ['from_sequence', '0'],
      ['through_sequence', '1.5'],
      ['from_sequence', 'abc'],
    ] as const) {
      const dto = plainToInstance(SecurityAuditVerifyDto, { [field]: raw });
      const errors = (await validate(dto)).filter((e) => e.property === field);
      expect(errors).toHaveLength(1);
    }
  });
});

describe('SecurityAuditRequestGrantDto duration', () => {
  const base = {
    intent_id: UUID,
    tenant_id: UUID,
    grantee_id: UUID,
    purpose_reference: 'case-1',
  };

  it('coerces duration_minutes and bounds it to 1..60', async () => {
    const dto = plainToInstance(SecurityAuditRequestGrantDto, {
      ...base,
      duration_minutes: '30',
    });
    expect(dto.duration_minutes).toBe(30);
    expect(
      (await validate(dto)).filter((e) => e.property === 'duration_minutes'),
    ).toEqual([]);
    for (const bad of ['0', '61', 'x']) {
      const d = plainToInstance(SecurityAuditRequestGrantDto, {
        ...base,
        duration_minutes: bad,
      });
      expect(
        (await validate(d)).filter((e) => e.property === 'duration_minutes'),
      ).toHaveLength(1);
    }
  });

  it('rejects an empty or over-long purpose reference and non-v4 ids', async () => {
    for (const over of [
      { purpose_reference: '' },
      { purpose_reference: 'x'.repeat(201) },
      { tenant_id: 'nope' },
    ]) {
      const d = plainToInstance(SecurityAuditRequestGrantDto, {
        ...base,
        duration_minutes: 10,
        ...over,
      });
      const props = (await validate(d)).map((e) => e.property);
      expect(props).toContain(Object.keys(over)[0]);
    }
  });
});
