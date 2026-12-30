// INV-VERIFY-024-CLASS: Enumerates every locale-policy production file and asserts none hard-codes a review deadline.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  resolveJurisdiction,
  toJurisdictionDto,
} from '../settings/locale-policy.helper';
import { mockPrisma, TENANT } from './locale-policy-fixtures.spec-helper';

/**
 * FR-010 (BP-LEGAL-001): rights deadlines, retention and lawful bases come only
 * from the approved, versioned matrix of the server-derived jurisdiction; no
 * example number of days or hours is a product default.
 */
describe('FR-010 jurisdiction-selected legal values, no numeric defaults', () => {
  it('selects only an approved profile of the caller tenant', async () => {
    const db = mockPrisma();
    await resolveJurisdiction(db as never, TENANT);
    expect(db.jurisdiction_profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, approved_by_decision: { not: null } },
      }),
    );
  });

  it('reports not_configured with no legal value when no approved profile exists', async () => {
    const db = mockPrisma();
    expect(
      toJurisdictionDto(await resolveJurisdiction(db as never, TENANT)),
    ).toEqual({
      status: 'not_configured',
      country_code: null,
      matrix_version: null,
      rights_deadline_policy_ref: null,
      retention_policy_ref: null,
    });
  });

  it('carries matrix references, never day counts', () => {
    const dto = toJurisdictionDto({
      country_code: 'XX',
      matrix_version: 'M-1',
      rights_deadline_policy_ref: 'matrix:M-1#rights',
      retention_policy_ref: 'matrix:M-1#retention',
    });
    expect(dto.status).toBe('configured');
    expect(Object.values(dto).some((v) => typeof v === 'number')).toBe(false);
  });

  it('static check: no numeric deadline or retention constant in privacy code', () => {
    const files = readdirSync(__dirname)
      .filter(
        (f) => /^locale-policy-(rights|erasure)/.test(f) && f.endsWith('.ts'),
      )
      .map((f) => join(__dirname, f))
      .concat(join(__dirname, '..', 'settings', 'locale-policy.helper.ts'));
    expect(files.length).toBeGreaterThan(3);
    const deadline =
      /\b\d+\s*\*?\s*(days?|hours?|DAY|HOUR|_DAYS|_HOURS)\b|\b(30|72)\s*\*\s*(24|60)/;
    for (const file of files) {
      expect({ file, hit: deadline.test(readFileSync(file, 'utf8')) }).toEqual({
        file,
        hit: false,
      });
    }
  });
});
