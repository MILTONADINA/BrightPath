import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AuditSearchQueryDto } from './audit-search-query.dto';

const check = (plain: Record<string, unknown>) =>
  validateSync(plainToInstance(AuditSearchQueryDto, plain), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('AuditSearchQueryDto validation', () => {
  it('accepts an empty query and a fully-filtered query', () => {
    expect(check({})).toHaveLength(0);
    expect(
      check({
        limit: '100',
        after: 'abc',
        created_from: '2026-01-01T00:00:00Z',
        created_to: '2026-02-01T00:00:00Z',
        actor_id: '33333333-3333-4333-8333-333333333333',
        action: 'UPDATE',
        entity_type: 'Grade',
        entity_id: '44444444-4444-4444-8444-444444444444',
        school_id: '55555555-5555-4555-8555-555555555555',
      }),
    ).toHaveLength(0);
  });

  it('refuses a page larger than 100', () => {
    expect(check({ limit: '101' }).length).toBeGreaterThan(0);
  });

  it('refuses a non-UUID school_id (no free-text school lookup)', () => {
    expect(check({ school_id: "' OR 1=1 --" }).length).toBeGreaterThan(0);
  });

  it('refuses an unknown key (no hidden filter such as changes or payload)', () => {
    expect(check({ changes: 'x' }).length).toBeGreaterThan(0);
  });
});
