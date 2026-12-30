import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  SaasLifecyclePageQueryDto,
  SaasLifecycleRenewalDto,
} from './saas-lifecycle.dto';

describe('saas lifecycle DTO numeric coercion', () => {
  it('coerces query strings for paging', () => {
    const q = plainToInstance(SaasLifecyclePageQueryDto, {
      limit: '10',
      after: '3',
    });
    expect(q.limit).toBe(10);
    expect(q.after).toBe(3);
    expect(validateSync(q)).toHaveLength(0);
    const bad = plainToInstance(SaasLifecyclePageQueryDto, { limit: '101' });
    expect(validateSync(bad).map((e) => e.property)).toContain('limit');
  });

  it('coerces base_version and term_no on renewal bodies', () => {
    const r = plainToInstance(SaasLifecycleRenewalDto, {
      base_version: '2',
      term_no: '5',
    });
    expect(r.base_version).toBe(2);
    expect(r.term_no).toBe(5);
  });
});
