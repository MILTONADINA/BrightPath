import { lockAcademicParent } from '../academic/academic-parent-lock';
import { analyticsOrganizationSql } from '../analytics/analytics-access-scope.helper';
import { storeReadScopeSql } from '../assets/assets-stores-scope.helper';
import { lockRestoreParents } from '../backup/backup-restore-lock.helper';
import { liveStudentSql } from '../boarding/boarding-live-student.sql';
import { sameCurrencySql } from '../finance/finance-analytics-scope.helper';
import { mergeJsonbColumn } from './jsonb-merge.util';
import { assertSafeIdentifier } from './safe-sql-identifier.helper';

// INV-SEC-033: every raw-SQL identifier call site must route through the one
// shared guard. These specs fail if a call site stops consulting it.
jest.mock('./safe-sql-identifier.helper', () => {
  const actual = jest.requireActual<
    typeof import('./safe-sql-identifier.helper')
  >('./safe-sql-identifier.helper');
  return {
    ...actual,
    assertSafeIdentifier: jest.fn(actual.assertSafeIdentifier),
  };
});

const guard = jest.mocked(assertSafeIdentifier);
const REFUSED = /refusing to build SQL with an unsafe/;
const TENANT = '11111111-1111-4111-8111-111111111111';
const ROW = '22222222-2222-4222-8222-222222222222';
const scope = { tenantWide: false, organizationIds: [ROW] };

/** Make the next guard call refuse, as it would for a hostile identifier. */
function refuseNextCall(): void {
  guard.mockImplementationOnce((name: string, what: string) => {
    throw new Error(`refusing to build SQL with an unsafe ${what} ${name}`);
  });
}

describe('raw SQL identifier call sites consult assertSafeIdentifier', () => {
  beforeEach(() => guard.mockClear());

  it('mergeJsonbColumn guards the table and the column it interpolates', async () => {
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };
    await mergeJsonbColumn(prisma, {
      table: 'organizations',
      column: 'settings',
      id: ROW,
      tenantId: TENANT,
      patch: { a: 1 },
    });
    expect(guard).toHaveBeenCalledWith(
      'organizations',
      'jsonb merge table',
      expect.objectContaining({
        allowed: expect.arrayContaining(['organizations']),
      }),
    );
    expect(guard).toHaveBeenCalledWith(
      'settings',
      'jsonb merge column',
      expect.objectContaining({ allowed: ['settings'] }),
    );
  });

  it('mergeJsonbColumn issues no statement when the guard refuses', async () => {
    const prisma = { $executeRaw: jest.fn() };
    refuseNextCall();
    await expect(
      mergeJsonbColumn(prisma, {
        table: 'organizations',
        column: 'settings',
        id: ROW,
        tenantId: TENANT,
        patch: {},
      }),
    ).rejects.toThrow(REFUSED);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('mergeJsonbColumn still refuses a table outside its allow-list', async () => {
    const prisma = { $executeRaw: jest.fn() };
    await expect(
      mergeJsonbColumn(prisma, {
        table: 'profiles; DROP TABLE x',
        column: 'settings',
        id: ROW,
        tenantId: TENANT,
        patch: {},
      }),
    ).rejects.toThrow(/Illegal jsonb merge target/);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('liveStudentSql refuses a leading-underscore alias the legacy regex let through', () => {
    expect(() => liveStudentSql('_s', 'a')).toThrow(REFUSED);
    expect(() => liveStudentSql('s', '_a')).toThrow(REFUSED);
  });

  it('sameCurrencySql refuses a leading-underscore alias the legacy regex let through', () => {
    expect(() => sameCurrencySql('_i', 'KES')).toThrow(REFUSED);
  });

  it('analyticsOrganizationSql refuses a leading-underscore column the legacy regex let through', () => {
    expect(() => analyticsOrganizationSql(scope, '_i.organization_id')).toThrow(
      REFUSED,
    );
  });

  it('storeReadScopeSql routes its column through the guard', () => {
    refuseNextCall();
    expect(() => storeReadScopeSql(scope)).toThrow(REFUSED);
  });

  it('lockAcademicParent refuses a hostile table before querying', async () => {
    const tx = { $queryRaw: jest.fn() };
    const hostile: string = 'courses; DROP TABLE courses';
    await expect(
      lockAcademicParent(
        tx as never,
        hostile as Parameters<typeof lockAcademicParent>[1],
        ROW,
        TENANT,
      ),
    ).rejects.toThrow(REFUSED);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('lockRestoreParents routes the qualified table through the guard', async () => {
    const tx = { $queryRaw: jest.fn() };
    refuseNextCall();
    await expect(lockRestoreParents(tx, TENANT, ['terms'])).rejects.toThrow(
      REFUSED,
    );
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('well-formed but unlisted identifiers are refused at every allow-listed call site', () => {
    expect(() => liveStudentSql('t', 'a')).toThrow(REFUSED);
    expect(() => liveStudentSql('s', 'zz')).toThrow(REFUSED);
    expect(() => sameCurrencySql('zz', 'KES')).toThrow(REFUSED);
    expect(() => analyticsOrganizationSql(scope, 'zz.organization_id')).toThrow(
      REFUSED,
    );
    expect(() =>
      storeReadScopeSql(
        scope,
        'zz.organization_id' as Parameters<typeof storeReadScopeSql>[1],
      ),
    ).toThrow(REFUSED);
  });
});
