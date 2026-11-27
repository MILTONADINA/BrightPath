import { filterException as f25Filter } from '../../common/filters/error-envelope.fixture';
import * as f25Policy from '../../common/graph-native-offline-journeys-policy-helper';
import { BadRequestException as BadRequestExceptionF25 } from '@nestjs/common';
import { validate } from 'class-validator';
import { SyncPushDto } from './sync-push.dto';

describe('SyncPushDto', () => {
  it('accepts an empty payload because every field is optional', async () => {
    await expect(validate(new SyncPushDto())).resolves.toEqual([]);
  });

  it('validates identifiers, string timestamps, and bounded version tags', async () => {
    const dto = new SyncPushDto();
    dto.id = 'not-a-uuid';
    dto.updated_at = 123 as never;
    dto._version = 'v'.repeat(51);

    const errors = await validate(dto);

    expect(errors.map(({ property }) => property).sort()).toEqual([
      '_version',
      'id',
      'updated_at',
    ]);
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0371-R01-AC-001: Validation and pre-auth errors retain entered work without revealing account existence', () => {
    const r = f25Filter(
      new BadRequestExceptionF25({
        message: 'Validation failed',
        errors: [
          {
            field: 'table',
            constraints: { isIn: 'table must be allowlisted' },
          },
        ],
      }),
    );
    expect(r.status).toBe(400);
    expect(r.body.error.details).toEqual({ fields: ['table'] });
    expect(r.body.error.client_transition).toBe('show_field_errors');
    expect(f25Policy.preAuthFailureMessageKey(true)).toBe(
      f25Policy.preAuthFailureMessageKey(false),
    );
  });
});
